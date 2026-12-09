//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_attachment_dto.g.dart';

/// ApproveAttachmentDto
///
/// Properties:
/// * [intentId] - Client intent identity; a retry with the same value replays the original decision
/// * [baseVersion] - Placement version the approver read; stale values are refused
/// * [reason] - Reason recorded with the approval decision
/// * [evidenceVersions] - Site/plan evidence versions the approver reviewed (keys site.<class> / plan.<class>); any difference from the current versions is refused with PLACEMENT.EVIDENCE.STALE
@BuiltValue()
abstract class ApproveAttachmentDto
    implements Built<ApproveAttachmentDto, ApproveAttachmentDtoBuilder> {
  /// Client intent identity; a retry with the same value replays the original decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Placement version the approver read; stale values are refused
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Reason recorded with the approval decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Site/plan evidence versions the approver reviewed (keys site.<class> / plan.<class>); any difference from the current versions is refused with PLACEMENT.EVIDENCE.STALE
  @BuiltValueField(wireName: r'evidence_versions')
  JsonObject? get evidenceVersions;

  ApproveAttachmentDto._();

  factory ApproveAttachmentDto([void updates(ApproveAttachmentDtoBuilder b)]) =
      _$ApproveAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveAttachmentDto> get serializer =>
      _$ApproveAttachmentDtoSerializer();
}

class _$ApproveAttachmentDtoSerializer
    implements PrimitiveSerializer<ApproveAttachmentDto> {
  @override
  final Iterable<Type> types = const [
    ApproveAttachmentDto,
    _$ApproveAttachmentDto,
  ];

  @override
  final String wireName = r'ApproveAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.evidenceVersions != null) {
      yield r'evidence_versions';
      yield serializers.serialize(
        object.evidenceVersions,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveAttachmentDto object, {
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
    required ApproveAttachmentDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        case r'evidence_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.evidenceVersions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveAttachmentDtoBuilder();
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
