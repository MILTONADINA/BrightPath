//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_approval_dto.g.dart';

/// CreateApprovalDto
///
/// Properties:
/// * [messageId] - Message/template UUID to gate
/// * [reviewerRole] - Role expected to review (e.g. principal)
/// * [expiresAt] - ISO expiry for the approval window
/// * [priority] - Priority label (advisory)
/// * [reason] - Reason / note for the reviewer
@BuiltValue()
abstract class CreateApprovalDto
    implements Built<CreateApprovalDto, CreateApprovalDtoBuilder> {
  /// Message/template UUID to gate
  @BuiltValueField(wireName: r'messageId')
  String get messageId;

  /// Role expected to review (e.g. principal)
  @BuiltValueField(wireName: r'reviewerRole')
  String get reviewerRole;

  /// ISO expiry for the approval window
  @BuiltValueField(wireName: r'expiresAt')
  String? get expiresAt;

  /// Priority label (advisory)
  @BuiltValueField(wireName: r'priority')
  String? get priority;

  /// Reason / note for the reviewer
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  CreateApprovalDto._();

  factory CreateApprovalDto([void updates(CreateApprovalDtoBuilder b)]) =
      _$CreateApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateApprovalDto> get serializer =>
      _$CreateApprovalDtoSerializer();
}

class _$CreateApprovalDtoSerializer
    implements PrimitiveSerializer<CreateApprovalDto> {
  @override
  final Iterable<Type> types = const [CreateApprovalDto, _$CreateApprovalDto];

  @override
  final String wireName = r'CreateApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'messageId';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'reviewerRole';
    yield serializers.serialize(
      object.reviewerRole,
      specifiedType: const FullType(String),
    );
    if (object.expiresAt != null) {
      yield r'expiresAt';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateApprovalDto object, {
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
    required CreateApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'messageId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageId = valueDes;
          break;
        case r'reviewerRole':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerRole = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priority = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateApprovalDtoBuilder();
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
