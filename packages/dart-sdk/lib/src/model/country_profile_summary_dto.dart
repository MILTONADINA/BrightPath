//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_summary_dto.g.dart';

/// CountryProfileSummaryDto
///
/// Properties:
/// * [countryCode]
/// * [version]
/// * [status]
/// * [locales]
/// * [currencies]
/// * [evidencedAt]
@BuiltValue()
abstract class CountryProfileSummaryDto
    implements
        Built<CountryProfileSummaryDto, CountryProfileSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'status')
  CountryProfileSummaryDtoStatusEnum get status;
  // enum statusEnum {  PROPOSAL,  EVIDENCED,  RETIRED,  };

  @BuiltValueField(wireName: r'locales')
  BuiltList<String> get locales;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'evidenced_at')
  DateTime? get evidencedAt;

  CountryProfileSummaryDto._();

  factory CountryProfileSummaryDto([
    void updates(CountryProfileSummaryDtoBuilder b),
  ]) = _$CountryProfileSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileSummaryDto> get serializer =>
      _$CountryProfileSummaryDtoSerializer();
}

class _$CountryProfileSummaryDtoSerializer
    implements PrimitiveSerializer<CountryProfileSummaryDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileSummaryDto,
    _$CountryProfileSummaryDto,
  ];

  @override
  final String wireName = r'CountryProfileSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CountryProfileSummaryDtoStatusEnum),
    );
    yield r'locales';
    yield serializers.serialize(
      object.locales,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'evidenced_at';
    yield object.evidencedAt == null
        ? null
        : serializers.serialize(
            object.evidencedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CountryProfileSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileSummaryDtoStatusEnum,
                    ),
                  )
                  as CountryProfileSummaryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'locales':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.locales.replace(valueDes);
          break;
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'evidenced_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.evidencedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileSummaryDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class CountryProfileSummaryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROPOSAL')
  static const CountryProfileSummaryDtoStatusEnum PROPOSAL =
      _$countryProfileSummaryDtoStatusEnum_PROPOSAL;
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const CountryProfileSummaryDtoStatusEnum EVIDENCED =
      _$countryProfileSummaryDtoStatusEnum_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'RETIRED')
  static const CountryProfileSummaryDtoStatusEnum RETIRED =
      _$countryProfileSummaryDtoStatusEnum_RETIRED;

  static Serializer<CountryProfileSummaryDtoStatusEnum> get serializer =>
      _$countryProfileSummaryDtoStatusEnumSerializer;

  const CountryProfileSummaryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CountryProfileSummaryDtoStatusEnum> get values =>
      _$countryProfileSummaryDtoStatusEnumValues;
  static CountryProfileSummaryDtoStatusEnum valueOf(String name) =>
      _$countryProfileSummaryDtoStatusEnumValueOf(name);
}
