//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_version_dto.g.dart';

/// CountryProfileVersionDto
///
/// Properties:
/// * [countryCode]
/// * [version]
/// * [status]
/// * [locales]
/// * [currencies]
/// * [evidencedAt]
/// * [institutionTypes]
/// * [scripts]
/// * [direction]
/// * [timezonePolicy]
/// * [calendarPolicy]
/// * [rules]
/// * [deviceEnvelopeRef]
/// * [evidenceRefs]
@BuiltValue()
abstract class CountryProfileVersionDto
    implements
        Built<CountryProfileVersionDto, CountryProfileVersionDtoBuilder> {
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'status')
  CountryProfileVersionDtoStatusEnum get status;
  // enum statusEnum {  PROPOSAL,  EVIDENCED,  RETIRED,  };

  @BuiltValueField(wireName: r'locales')
  BuiltList<String> get locales;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'evidenced_at')
  DateTime? get evidencedAt;

  @BuiltValueField(wireName: r'institution_types')
  BuiltList<String> get institutionTypes;

  @BuiltValueField(wireName: r'scripts')
  BuiltList<String> get scripts;

  @BuiltValueField(wireName: r'direction')
  CountryProfileVersionDtoDirectionEnum get direction;
  // enum directionEnum {  LTR,  RTL,  };

  @BuiltValueField(wireName: r'timezone_policy')
  BuiltMap<String, JsonObject?> get timezonePolicy;

  @BuiltValueField(wireName: r'calendar_policy')
  BuiltMap<String, JsonObject?> get calendarPolicy;

  @BuiltValueField(wireName: r'rules')
  BuiltMap<String, JsonObject?> get rules;

  @BuiltValueField(wireName: r'device_envelope_ref')
  String? get deviceEnvelopeRef;

  @BuiltValueField(wireName: r'evidence_refs')
  BuiltMap<String, BuiltList<String>> get evidenceRefs;

  CountryProfileVersionDto._();

  factory CountryProfileVersionDto([
    void updates(CountryProfileVersionDtoBuilder b),
  ]) = _$CountryProfileVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileVersionDto> get serializer =>
      _$CountryProfileVersionDtoSerializer();
}

class _$CountryProfileVersionDtoSerializer
    implements PrimitiveSerializer<CountryProfileVersionDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileVersionDto,
    _$CountryProfileVersionDto,
  ];

  @override
  final String wireName = r'CountryProfileVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileVersionDto object, {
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
      specifiedType: const FullType(CountryProfileVersionDtoStatusEnum),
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
    yield r'institution_types';
    yield serializers.serialize(
      object.institutionTypes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'scripts';
    yield serializers.serialize(
      object.scripts,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(CountryProfileVersionDtoDirectionEnum),
    );
    yield r'timezone_policy';
    yield serializers.serialize(
      object.timezonePolicy,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'calendar_policy';
    yield serializers.serialize(
      object.calendarPolicy,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'rules';
    yield serializers.serialize(
      object.rules,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'device_envelope_ref';
    yield object.deviceEnvelopeRef == null
        ? null
        : serializers.serialize(
            object.deviceEnvelopeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(BuiltList, [FullType(String)]),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileVersionDto object, {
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
    required CountryProfileVersionDtoBuilder result,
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
                      CountryProfileVersionDtoStatusEnum,
                    ),
                  )
                  as CountryProfileVersionDtoStatusEnum;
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
        case r'institution_types':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.institutionTypes.replace(valueDes);
          break;
        case r'scripts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.scripts.replace(valueDes);
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileVersionDtoDirectionEnum,
                    ),
                  )
                  as CountryProfileVersionDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'timezone_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.timezonePolicy.replace(valueDes);
          break;
        case r'calendar_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.calendarPolicy.replace(valueDes);
          break;
        case r'rules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.rules.replace(valueDes);
          break;
        case r'device_envelope_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceEnvelopeRef = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(BuiltList, [FullType(String)]),
                    ]),
                  )
                  as BuiltMap<String, BuiltList<String>>;
          result.evidenceRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileVersionDtoBuilder();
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

class CountryProfileVersionDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROPOSAL')
  static const CountryProfileVersionDtoStatusEnum PROPOSAL =
      _$countryProfileVersionDtoStatusEnum_PROPOSAL;
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const CountryProfileVersionDtoStatusEnum EVIDENCED =
      _$countryProfileVersionDtoStatusEnum_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'RETIRED')
  static const CountryProfileVersionDtoStatusEnum RETIRED =
      _$countryProfileVersionDtoStatusEnum_RETIRED;

  static Serializer<CountryProfileVersionDtoStatusEnum> get serializer =>
      _$countryProfileVersionDtoStatusEnumSerializer;

  const CountryProfileVersionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CountryProfileVersionDtoStatusEnum> get values =>
      _$countryProfileVersionDtoStatusEnumValues;
  static CountryProfileVersionDtoStatusEnum valueOf(String name) =>
      _$countryProfileVersionDtoStatusEnumValueOf(name);
}

class CountryProfileVersionDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LTR')
  static const CountryProfileVersionDtoDirectionEnum LTR =
      _$countryProfileVersionDtoDirectionEnum_LTR;
  @BuiltValueEnumConst(wireName: r'RTL')
  static const CountryProfileVersionDtoDirectionEnum RTL =
      _$countryProfileVersionDtoDirectionEnum_RTL;

  static Serializer<CountryProfileVersionDtoDirectionEnum> get serializer =>
      _$countryProfileVersionDtoDirectionEnumSerializer;

  const CountryProfileVersionDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<CountryProfileVersionDtoDirectionEnum> get values =>
      _$countryProfileVersionDtoDirectionEnumValues;
  static CountryProfileVersionDtoDirectionEnum valueOf(String name) =>
      _$countryProfileVersionDtoDirectionEnumValueOf(name);
}
