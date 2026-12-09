//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_label_set_dto.g.dart';

/// CountryProfileLabelSetDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [labelSet]
/// * [values]
/// * [purposeRef]
/// * [version]
/// * [intentId]
@BuiltValue()
abstract class CountryProfileLabelSetDto
    implements
        Built<CountryProfileLabelSetDto, CountryProfileLabelSetDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'label_set')
  CountryProfileLabelSetDtoLabelSetEnum get labelSet;
  // enum labelSetEnum {  FAMILY_RELATIONSHIP,  GENDER,  RELIGION,  DISABILITY,  };

  @BuiltValueField(wireName: r'values')
  BuiltList<String> get values;

  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CountryProfileLabelSetDto._();

  factory CountryProfileLabelSetDto([
    void updates(CountryProfileLabelSetDtoBuilder b),
  ]) = _$CountryProfileLabelSetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileLabelSetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileLabelSetDto> get serializer =>
      _$CountryProfileLabelSetDtoSerializer();
}

class _$CountryProfileLabelSetDtoSerializer
    implements PrimitiveSerializer<CountryProfileLabelSetDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileLabelSetDto,
    _$CountryProfileLabelSetDto,
  ];

  @override
  final String wireName = r'CountryProfileLabelSetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileLabelSetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'label_set';
    yield serializers.serialize(
      object.labelSet,
      specifiedType: const FullType(CountryProfileLabelSetDtoLabelSetEnum),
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileLabelSetDto object, {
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
    required CountryProfileLabelSetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'label_set':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileLabelSetDtoLabelSetEnum,
                    ),
                  )
                  as CountryProfileLabelSetDtoLabelSetEnum;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
  CountryProfileLabelSetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileLabelSetDtoBuilder();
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

class CountryProfileLabelSetDtoLabelSetEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FAMILY_RELATIONSHIP')
  static const CountryProfileLabelSetDtoLabelSetEnum FAMILY_RELATIONSHIP =
      _$countryProfileLabelSetDtoLabelSetEnum_FAMILY_RELATIONSHIP;
  @BuiltValueEnumConst(wireName: r'GENDER')
  static const CountryProfileLabelSetDtoLabelSetEnum GENDER =
      _$countryProfileLabelSetDtoLabelSetEnum_GENDER;
  @BuiltValueEnumConst(wireName: r'RELIGION')
  static const CountryProfileLabelSetDtoLabelSetEnum RELIGION =
      _$countryProfileLabelSetDtoLabelSetEnum_RELIGION;
  @BuiltValueEnumConst(wireName: r'DISABILITY')
  static const CountryProfileLabelSetDtoLabelSetEnum DISABILITY =
      _$countryProfileLabelSetDtoLabelSetEnum_DISABILITY;

  static Serializer<CountryProfileLabelSetDtoLabelSetEnum> get serializer =>
      _$countryProfileLabelSetDtoLabelSetEnumSerializer;

  const CountryProfileLabelSetDtoLabelSetEnum._(String name) : super(name);

  static BuiltSet<CountryProfileLabelSetDtoLabelSetEnum> get values =>
      _$countryProfileLabelSetDtoLabelSetEnumValues;
  static CountryProfileLabelSetDtoLabelSetEnum valueOf(String name) =>
      _$countryProfileLabelSetDtoLabelSetEnumValueOf(name);
}
