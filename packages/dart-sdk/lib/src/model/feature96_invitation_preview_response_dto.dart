//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_preview_response_dto.g.dart';

/// Feature96InvitationPreviewResponseDto
///
/// Properties:
/// * [valid]
/// * [code] - Present only when valid is false
/// * [role] - Role label of the intended grant
/// * [schoolName] - School name, if the grant is school-bound
/// * [maskedEmail] - Masked invitee address, e.g. j***@example.org
/// * [expiresAt]
@BuiltValue()
abstract class Feature96InvitationPreviewResponseDto
    implements
        Built<
          Feature96InvitationPreviewResponseDto,
          Feature96InvitationPreviewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  /// Present only when valid is false
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Role label of the intended grant
  @BuiltValueField(wireName: r'role')
  String? get role;

  /// School name, if the grant is school-bound
  @BuiltValueField(wireName: r'school_name')
  String? get schoolName;

  /// Masked invitee address, e.g. j***@example.org
  @BuiltValueField(wireName: r'masked_email')
  String? get maskedEmail;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  Feature96InvitationPreviewResponseDto._();

  factory Feature96InvitationPreviewResponseDto([
    void updates(Feature96InvitationPreviewResponseDtoBuilder b),
  ]) = _$Feature96InvitationPreviewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationPreviewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationPreviewResponseDto> get serializer =>
      _$Feature96InvitationPreviewResponseDtoSerializer();
}

class _$Feature96InvitationPreviewResponseDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationPreviewResponseDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationPreviewResponseDto,
    _$Feature96InvitationPreviewResponseDto,
  ];

  @override
  final String wireName = r'Feature96InvitationPreviewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationPreviewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
    if (object.schoolName != null) {
      yield r'school_name';
      yield serializers.serialize(
        object.schoolName,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.maskedEmail != null) {
      yield r'masked_email';
      yield serializers.serialize(
        object.maskedEmail,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96InvitationPreviewResponseDto object, {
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
    required Feature96InvitationPreviewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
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
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'school_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.schoolName = valueDes;
          break;
        case r'masked_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.maskedEmail = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96InvitationPreviewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationPreviewResponseDtoBuilder();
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
