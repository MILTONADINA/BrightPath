//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_organization_dto.g.dart';

/// UpdateOrganizationDto
///
/// Properties:
/// * [name] - Organization name
/// * [code] - Organization code / registration number
/// * [address] - Street address
/// * [city] - City
/// * [postalCode] - Postal code
/// * [phone] - Contact phone number
/// * [email] - Contact email address
/// * [website] - Website URL
/// * [principalName] - Primary contact / principal name
/// * [establishedYear] - Year established
@BuiltValue()
abstract class UpdateOrganizationDto
    implements Built<UpdateOrganizationDto, UpdateOrganizationDtoBuilder> {
  /// Organization name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Organization code / registration number
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Street address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// City
  @BuiltValueField(wireName: r'city')
  String? get city;

  /// Postal code
  @BuiltValueField(wireName: r'postal_code')
  String? get postalCode;

  /// Contact phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Contact email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Website URL
  @BuiltValueField(wireName: r'website')
  String? get website;

  /// Primary contact / principal name
  @BuiltValueField(wireName: r'principal_name')
  String? get principalName;

  /// Year established
  @BuiltValueField(wireName: r'established_year')
  num? get establishedYear;

  UpdateOrganizationDto._();

  factory UpdateOrganizationDto([
    void updates(UpdateOrganizationDtoBuilder b),
  ]) = _$UpdateOrganizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateOrganizationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateOrganizationDto> get serializer =>
      _$UpdateOrganizationDtoSerializer();
}

class _$UpdateOrganizationDtoSerializer
    implements PrimitiveSerializer<UpdateOrganizationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateOrganizationDto,
    _$UpdateOrganizationDto,
  ];

  @override
  final String wireName = r'UpdateOrganizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateOrganizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
        specifiedType: const FullType(String),
      );
    }
    if (object.city != null) {
      yield r'city';
      yield serializers.serialize(
        object.city,
        specifiedType: const FullType(String),
      );
    }
    if (object.postalCode != null) {
      yield r'postal_code';
      yield serializers.serialize(
        object.postalCode,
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
    if (object.website != null) {
      yield r'website';
      yield serializers.serialize(
        object.website,
        specifiedType: const FullType(String),
      );
    }
    if (object.principalName != null) {
      yield r'principal_name';
      yield serializers.serialize(
        object.principalName,
        specifiedType: const FullType(String),
      );
    }
    if (object.establishedYear != null) {
      yield r'established_year';
      yield serializers.serialize(
        object.establishedYear,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateOrganizationDto object, {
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
    required UpdateOrganizationDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'city':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.city = valueDes;
          break;
        case r'postal_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postalCode = valueDes;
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
        case r'website':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.website = valueDes;
          break;
        case r'principal_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalName = valueDes;
          break;
        case r'established_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.establishedYear = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateOrganizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateOrganizationDtoBuilder();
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
