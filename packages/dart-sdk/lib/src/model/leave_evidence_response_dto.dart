//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/leave_evidence_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_evidence_response_dto.g.dart';

/// LeaveEvidenceResponseDto
///
/// Properties:
/// * [leaveRequestId]
/// * [evidence]
@BuiltValue()
abstract class LeaveEvidenceResponseDto
    implements
        Built<LeaveEvidenceResponseDto, LeaveEvidenceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'leave_request_id')
  String get leaveRequestId;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<LeaveEvidenceItemDto> get evidence;

  LeaveEvidenceResponseDto._();

  factory LeaveEvidenceResponseDto([
    void updates(LeaveEvidenceResponseDtoBuilder b),
  ]) = _$LeaveEvidenceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveEvidenceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveEvidenceResponseDto> get serializer =>
      _$LeaveEvidenceResponseDtoSerializer();
}

class _$LeaveEvidenceResponseDtoSerializer
    implements PrimitiveSerializer<LeaveEvidenceResponseDto> {
  @override
  final Iterable<Type> types = const [
    LeaveEvidenceResponseDto,
    _$LeaveEvidenceResponseDto,
  ];

  @override
  final String wireName = r'LeaveEvidenceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveEvidenceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'leave_request_id';
    yield serializers.serialize(
      object.leaveRequestId,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(LeaveEvidenceItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveEvidenceResponseDto object, {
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
    required LeaveEvidenceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'leave_request_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveRequestId = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LeaveEvidenceItemDto),
            ]),
          ) as BuiltList<LeaveEvidenceItemDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveEvidenceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveEvidenceResponseDtoBuilder();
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
