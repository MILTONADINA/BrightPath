//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_profile_admin_dto.g.dart';

/// UpdateProfileAdminDto
///
/// Properties:
/// * [fullName] - Full name
/// * [email] - Email address
/// * [phone] - Phone number
/// * [tenantId] - Ignored — tenant enforced from JWT
@BuiltValue()
abstract class UpdateProfileAdminDto
    implements Built<UpdateProfileAdminDto, UpdateProfileAdminDtoBuilder> {
  /// Full name
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Ignored — tenant enforced from JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  UpdateProfileAdminDto._();

  factory UpdateProfileAdminDto([
    void updates(UpdateProfileAdminDtoBuilder b),
  ]) = _$UpdateProfileAdminDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateProfileAdminDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateProfileAdminDto> get serializer =>
      _$UpdateProfileAdminDtoSerializer();
}

class _$UpdateProfileAdminDtoSerializer
    implements PrimitiveSerializer<UpdateProfileAdminDto> {
  @override
  final Iterable<Type> types = const [
    UpdateProfileAdminDto,
    _$UpdateProfileAdminDto,
  ];

  @override
  final String wireName = r'UpdateProfileAdminDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateProfileAdminDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.fullName != null) {
      yield r'full_name';
      yield serializers.serialize(
        object.fullName,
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
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateProfileAdminDto object, {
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
    required UpdateProfileAdminDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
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
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateProfileAdminDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateProfileAdminDtoBuilder();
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
