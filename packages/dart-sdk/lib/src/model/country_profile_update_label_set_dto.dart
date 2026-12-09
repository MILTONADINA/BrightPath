//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_update_label_set_dto.g.dart';

/// CountryProfileUpdateLabelSetDto
///
/// Properties:
/// * [labelSet]
/// * [values] - Configured values; must include NOT_RECORDED.
/// * [purposeRef] - Reference to the approved purpose for collecting this label.
/// * [baseVersion] - Version the caller last read; stale answers 409.
/// * [intentId]
@BuiltValue()
abstract class CountryProfileUpdateLabelSetDto
    implements
        Built<
          CountryProfileUpdateLabelSetDto,
          CountryProfileUpdateLabelSetDtoBuilder
        > {
  @BuiltValueField(wireName: r'label_set')
  CountryProfileUpdateLabelSetDtoLabelSetEnum get labelSet;
  // enum labelSetEnum {  FAMILY_RELATIONSHIP,  GENDER,  RELIGION,  DISABILITY,  };

  /// Configured values; must include NOT_RECORDED.
  @BuiltValueField(wireName: r'values')
  BuiltList<String> get values;

  /// Reference to the approved purpose for collecting this label.
  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  /// Version the caller last read; stale answers 409.
  @BuiltValueField(wireName: r'base_version')
  int? get baseVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CountryProfileUpdateLabelSetDto._();

  factory CountryProfileUpdateLabelSetDto([
    void updates(CountryProfileUpdateLabelSetDtoBuilder b),
  ]) = _$CountryProfileUpdateLabelSetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileUpdateLabelSetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileUpdateLabelSetDto> get serializer =>
      _$CountryProfileUpdateLabelSetDtoSerializer();
}

class _$CountryProfileUpdateLabelSetDtoSerializer
    implements PrimitiveSerializer<CountryProfileUpdateLabelSetDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileUpdateLabelSetDto,
    _$CountryProfileUpdateLabelSetDto,
  ];

  @override
  final String wireName = r'CountryProfileUpdateLabelSetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileUpdateLabelSetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label_set';
    yield serializers.serialize(
      object.labelSet,
      specifiedType: const FullType(
        CountryProfileUpdateLabelSetDtoLabelSetEnum,
      ),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'purpose_ref';
    yield serializers.serialize(
      object.purposeRef,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(int),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileUpdateLabelSetDto object, {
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
    required CountryProfileUpdateLabelSetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label_set':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileUpdateLabelSetDtoLabelSetEnum,
                    ),
                  )
                  as CountryProfileUpdateLabelSetDtoLabelSetEnum;
          result.labelSet = valueDes;
          break;
        case r'values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.values.replace(valueDes);
          break;
        case r'purpose_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeRef = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileUpdateLabelSetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileUpdateLabelSetDtoBuilder();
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

class CountryProfileUpdateLabelSetDtoLabelSetEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FAMILY_RELATIONSHIP')
  static const CountryProfileUpdateLabelSetDtoLabelSetEnum FAMILY_RELATIONSHIP =
      _$countryProfileUpdateLabelSetDtoLabelSetEnum_FAMILY_RELATIONSHIP;
  @BuiltValueEnumConst(wireName: r'GENDER')
  static const CountryProfileUpdateLabelSetDtoLabelSetEnum GENDER =
      _$countryProfileUpdateLabelSetDtoLabelSetEnum_GENDER;
  @BuiltValueEnumConst(wireName: r'RELIGION')
  static const CountryProfileUpdateLabelSetDtoLabelSetEnum RELIGION =
      _$countryProfileUpdateLabelSetDtoLabelSetEnum_RELIGION;
  @BuiltValueEnumConst(wireName: r'DISABILITY')
  static const CountryProfileUpdateLabelSetDtoLabelSetEnum DISABILITY =
      _$countryProfileUpdateLabelSetDtoLabelSetEnum_DISABILITY;

  static Serializer<CountryProfileUpdateLabelSetDtoLabelSetEnum>
  get serializer => _$countryProfileUpdateLabelSetDtoLabelSetEnumSerializer;

  const CountryProfileUpdateLabelSetDtoLabelSetEnum._(String name)
    : super(name);

  static BuiltSet<CountryProfileUpdateLabelSetDtoLabelSetEnum> get values =>
      _$countryProfileUpdateLabelSetDtoLabelSetEnumValues;
  static CountryProfileUpdateLabelSetDtoLabelSetEnum valueOf(String name) =>
      _$countryProfileUpdateLabelSetDtoLabelSetEnumValueOf(name);
}
