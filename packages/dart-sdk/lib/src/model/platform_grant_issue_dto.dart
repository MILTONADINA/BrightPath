//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_grant_issue_dto.g.dart';

/// PlatformGrantIssueDto
///
/// Properties:
/// * [intentId] - Client intent; a retry with the same body returns the same grant
/// * [principalId] - The existing, active profile receiving the platform operator role (never the caller)
/// * [reason] - Recorded reason (stored as a digest)
@BuiltValue()
abstract class PlatformGrantIssueDto
    implements Built<PlatformGrantIssueDto, PlatformGrantIssueDtoBuilder> {
  /// Client intent; a retry with the same body returns the same grant
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The existing, active profile receiving the platform operator role (never the caller)
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  /// Recorded reason (stored as a digest)
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  PlatformGrantIssueDto._();

  factory PlatformGrantIssueDto([
    void updates(PlatformGrantIssueDtoBuilder b),
  ]) = _$PlatformGrantIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformGrantIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformGrantIssueDto> get serializer =>
      _$PlatformGrantIssueDtoSerializer();
}

class _$PlatformGrantIssueDtoSerializer
    implements PrimitiveSerializer<PlatformGrantIssueDto> {
  @override
  final Iterable<Type> types = const [
    PlatformGrantIssueDto,
    _$PlatformGrantIssueDto,
  ];

  @override
  final String wireName = r'PlatformGrantIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformGrantIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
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
    PlatformGrantIssueDto object, {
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
    required PlatformGrantIssueDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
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
  PlatformGrantIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformGrantIssueDtoBuilder();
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
