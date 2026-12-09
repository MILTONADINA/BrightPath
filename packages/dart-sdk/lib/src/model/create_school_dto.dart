//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_school_dto.g.dart';

/// CreateSchoolDto
///
/// Properties:
/// * [name] - School name
/// * [address] - School address
/// * [phone] - School phone number
/// * [email] - School email address
/// * [type] - School type (e.g. primary, secondary)
/// * [level] - Institution level (closed vocabulary); omitted leaves it unset
/// * [city] - City, county, or region
/// * [country] - Supported ISO 3166-1 alpha-2 country preset identifier
@BuiltValue()
abstract class CreateSchoolDto
    implements Built<CreateSchoolDto, CreateSchoolDtoBuilder> {
  /// School name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// School address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// School phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// School email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// School type (e.g. primary, secondary)
  @BuiltValueField(wireName: r'type')
  String? get type;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueField(wireName: r'level')
  CreateSchoolDtoLevelEnum? get level;
  // enum levelEnum {  pre-primary,  primary,  junior-secondary,  secondary,  tvet,  tertiary,  university,  postgraduate,  };

  /// City, county, or region
  @BuiltValueField(wireName: r'city')
  String? get city;

  /// Supported ISO 3166-1 alpha-2 country preset identifier
  @BuiltValueField(wireName: r'country')
  String? get country;

  CreateSchoolDto._();

  factory CreateSchoolDto([void updates(CreateSchoolDtoBuilder b)]) =
      _$CreateSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSchoolDto> get serializer =>
      _$CreateSchoolDtoSerializer();
}

class _$CreateSchoolDtoSerializer
    implements PrimitiveSerializer<CreateSchoolDto> {
  @override
  final Iterable<Type> types = const [CreateSchoolDto, _$CreateSchoolDto];

  @override
  final String wireName = r'CreateSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
    if (object.level != null) {
      yield r'level';
      yield serializers.serialize(
        object.level,
        specifiedType: const FullType(CreateSchoolDtoLevelEnum),
      );
    }
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.country != null) {
      yield r'country';
      yield serializers.serialize(
        object.country,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSchoolDto object, {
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
    required CreateSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.address = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateSchoolDtoLevelEnum),
                  )
                  as CreateSchoolDtoLevelEnum;
          result.level = valueDes;
          break;
        case r'city':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.city = valueDes;
          break;
        case r'country':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.country = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSchoolDtoBuilder();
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

class CreateSchoolDtoLevelEnum extends EnumClass {
  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'pre-primary')
  static const CreateSchoolDtoLevelEnum prePrimary =
      _$createSchoolDtoLevelEnum_prePrimary;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'primary')
  static const CreateSchoolDtoLevelEnum primary =
      _$createSchoolDtoLevelEnum_primary;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'junior-secondary')
  static const CreateSchoolDtoLevelEnum juniorSecondary =
      _$createSchoolDtoLevelEnum_juniorSecondary;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'secondary')
  static const CreateSchoolDtoLevelEnum secondary =
      _$createSchoolDtoLevelEnum_secondary;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'tvet')
  static const CreateSchoolDtoLevelEnum tvet = _$createSchoolDtoLevelEnum_tvet;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'tertiary')
  static const CreateSchoolDtoLevelEnum tertiary =
      _$createSchoolDtoLevelEnum_tertiary;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'university')
  static const CreateSchoolDtoLevelEnum university =
      _$createSchoolDtoLevelEnum_university;

  /// Institution level (closed vocabulary); omitted leaves it unset
  @BuiltValueEnumConst(wireName: r'postgraduate')
  static const CreateSchoolDtoLevelEnum postgraduate =
      _$createSchoolDtoLevelEnum_postgraduate;

  static Serializer<CreateSchoolDtoLevelEnum> get serializer =>
      _$createSchoolDtoLevelEnumSerializer;

  const CreateSchoolDtoLevelEnum._(String name) : super(name);

  static BuiltSet<CreateSchoolDtoLevelEnum> get values =>
      _$createSchoolDtoLevelEnumValues;
  static CreateSchoolDtoLevelEnum valueOf(String name) =>
      _$createSchoolDtoLevelEnumValueOf(name);
}
