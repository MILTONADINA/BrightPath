//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_driver_dto.g.dart';

/// UpdateDriverDto
///
/// Properties:
/// * [firstName] - Driver first name
/// * [lastName] - Driver last name (may be empty)
/// * [phone] - Phone number
/// * [licenseNumber] - License number
/// * [licenseExpiry] - License expiry date
/// * [status] - Driver status
/// * [notes] - Notes
@BuiltValue()
abstract class UpdateDriverDto
    implements Built<UpdateDriverDto, UpdateDriverDtoBuilder> {
  /// Driver first name
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  /// Driver last name (may be empty)
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// License number
  @BuiltValueField(wireName: r'license_number')
  String? get licenseNumber;

  /// License expiry date
  @BuiltValueField(wireName: r'license_expiry')
  String? get licenseExpiry;

  /// Driver status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateDriverDto._();

  factory UpdateDriverDto([void updates(UpdateDriverDtoBuilder b)]) =
      _$UpdateDriverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateDriverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateDriverDto> get serializer =>
      _$UpdateDriverDtoSerializer();
}

class _$UpdateDriverDtoSerializer
    implements PrimitiveSerializer<UpdateDriverDto> {
  @override
  final Iterable<Type> types = const [UpdateDriverDto, _$UpdateDriverDto];

  @override
  final String wireName = r'UpdateDriverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateDriverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.firstName != null) {
      yield r'first_name';
      yield serializers.serialize(
        object.firstName,
        specifiedType: const FullType(String),
      );
    }
    if (object.lastName != null) {
      yield r'last_name';
      yield serializers.serialize(
        object.lastName,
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
    if (object.licenseNumber != null) {
      yield r'license_number';
      yield serializers.serialize(
        object.licenseNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.licenseExpiry != null) {
      yield r'license_expiry';
      yield serializers.serialize(
        object.licenseExpiry,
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
    UpdateDriverDto object, {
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
    required UpdateDriverDtoBuilder result,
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
  UpdateDriverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateDriverDtoBuilder();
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
