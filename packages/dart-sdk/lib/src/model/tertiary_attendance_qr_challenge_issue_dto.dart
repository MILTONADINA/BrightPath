//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_qr_challenge_issue_dto.g.dart';

/// TertiaryAttendanceQrChallengeIssueDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same challenge
/// * [organizationId] - ADR-006 school leaf the session belongs to
@BuiltValue()
abstract class TertiaryAttendanceQrChallengeIssueDto
    implements
        Built<
          TertiaryAttendanceQrChallengeIssueDto,
          TertiaryAttendanceQrChallengeIssueDtoBuilder
        > {
  /// Client intent; a replay returns the same challenge
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 school leaf the session belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  TertiaryAttendanceQrChallengeIssueDto._();

  factory TertiaryAttendanceQrChallengeIssueDto([
    void updates(TertiaryAttendanceQrChallengeIssueDtoBuilder b),
  ]) = _$TertiaryAttendanceQrChallengeIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceQrChallengeIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceQrChallengeIssueDto> get serializer =>
      _$TertiaryAttendanceQrChallengeIssueDtoSerializer();
}

class _$TertiaryAttendanceQrChallengeIssueDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceQrChallengeIssueDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceQrChallengeIssueDto,
    _$TertiaryAttendanceQrChallengeIssueDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceQrChallengeIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceQrChallengeIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceQrChallengeIssueDto object, {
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
    required TertiaryAttendanceQrChallengeIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceQrChallengeIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceQrChallengeIssueDtoBuilder();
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
