//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_recovery_link_issue_dto.g.dart';

/// IdentityRecoveryLinkIssueDto
///
/// Properties:
/// * [intentId] - One id per click. A repeat of an intent that already issued answers without a link; to replace a lost link, send a new intent.
@BuiltValue()
abstract class IdentityRecoveryLinkIssueDto
    implements
        Built<IdentityRecoveryLinkIssueDto,
            IdentityRecoveryLinkIssueDtoBuilder> {
  /// One id per click. A repeat of an intent that already issued answers without a link; to replace a lost link, send a new intent.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  IdentityRecoveryLinkIssueDto._();

  factory IdentityRecoveryLinkIssueDto(
          [void updates(IdentityRecoveryLinkIssueDtoBuilder b)]) =
      _$IdentityRecoveryLinkIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityRecoveryLinkIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityRecoveryLinkIssueDto> get serializer =>
      _$IdentityRecoveryLinkIssueDtoSerializer();
}

class _$IdentityRecoveryLinkIssueDtoSerializer
    implements PrimitiveSerializer<IdentityRecoveryLinkIssueDto> {
  @override
  final Iterable<Type> types = const [
    IdentityRecoveryLinkIssueDto,
    _$IdentityRecoveryLinkIssueDto
  ];

  @override
  final String wireName = r'IdentityRecoveryLinkIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityRecoveryLinkIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityRecoveryLinkIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required IdentityRecoveryLinkIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  IdentityRecoveryLinkIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityRecoveryLinkIssueDtoBuilder();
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
