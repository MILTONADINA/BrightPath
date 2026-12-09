//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_driver_dto.g.dart';

/// CreateDriverDto
///
/// Properties:
/// * [firstName] - Driver given name. May be empty only when last_name is given; at least one name part is required.
/// * [lastName] - Driver family name (optional; single-part names are valid)
/// * [phone] - Phone number
/// * [licenseNumber] - License number
/// * [licenseExpiry] - License expiry date
/// * [organizationId] - Organization ID
/// * [staffId] - Staff ID
/// * [nationalId] - National ID number
/// * [licenseClass] - License class
/// * [status] - Driver status
/// * [notes] - Notes
@BuiltValue()
abstract class CreateDriverDto
    implements Built<CreateDriverDto, CreateDriverDtoBuilder> {
  /// Driver given name. May be empty only when last_name is given; at least one name part is required.
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  /// Driver family name (optional; single-part names are valid)
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String get phone;

  /// License number
  @BuiltValueField(wireName: r'license_number')
  String get licenseNumber;

  /// License expiry date
  @BuiltValueField(wireName: r'license_expiry')
  String get licenseExpiry;

  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Staff ID
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  /// National ID number
  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  /// License class
  @BuiltValueField(wireName: r'license_class')
  String? get licenseClass;

  /// Driver status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateDriverDto._();

  factory CreateDriverDto([void updates(CreateDriverDtoBuilder b)]) =
      _$CreateDriverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDriverDtoBuilder b) => b..lastName = '';

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDriverDto> get serializer =>
      _$CreateDriverDtoSerializer();
}

class _$CreateDriverDtoSerializer
    implements PrimitiveSerializer<CreateDriverDto> {
  @override
  final Iterable<Type> types = const [CreateDriverDto, _$CreateDriverDto];

  @override
  final String wireName = r'CreateDriverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDriverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    if (object.lastName != null) {
      yield r'last_name';
      yield serializers.serialize(
        object.lastName,
        specifiedType: const FullType(String),
      );
    }
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    yield r'license_number';
    yield serializers.serialize(
      object.licenseNumber,
      specifiedType: const FullType(String),
    );
    yield r'license_expiry';
    yield serializers.serialize(
      object.licenseExpiry,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
    if (object.nationalId != null) {
      yield r'national_id';
      yield serializers.serialize(
        object.nationalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.licenseClass != null) {
      yield r'license_class';
      yield serializers.serialize(
        object.licenseClass,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateDriverDto object, {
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
    required CreateDriverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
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
        case r'license_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.licenseNumber = valueDes;
          break;
        case r'license_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.licenseExpiry = valueDes;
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'national_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nationalId = valueDes;
          break;
        case r'license_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.licenseClass = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateDriverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDriverDtoBuilder();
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
