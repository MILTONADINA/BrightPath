//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_evidence_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_evidence_response_dto.g.dart';

/// StaffWorkLeaveEvidenceResponseDto
///
/// Properties:
/// * [leaveRequestId]
/// * [evidence]
@BuiltValue()
abstract class StaffWorkLeaveEvidenceResponseDto
    implements
        Built<
          StaffWorkLeaveEvidenceResponseDto,
          StaffWorkLeaveEvidenceResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'leave_request_id')
  String get leaveRequestId;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<StaffWorkLeaveEvidenceRefDto> get evidence;

  StaffWorkLeaveEvidenceResponseDto._();

  factory StaffWorkLeaveEvidenceResponseDto([
    void updates(StaffWorkLeaveEvidenceResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveEvidenceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveEvidenceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveEvidenceResponseDto> get serializer =>
      _$StaffWorkLeaveEvidenceResponseDtoSerializer();
}

class _$StaffWorkLeaveEvidenceResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveEvidenceResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveEvidenceResponseDto,
    _$StaffWorkLeaveEvidenceResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveEvidenceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveEvidenceResponseDto object, {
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
        FullType(StaffWorkLeaveEvidenceRefDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveEvidenceResponseDto object, {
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
    required StaffWorkLeaveEvidenceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'leave_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveRequestId = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveEvidenceRefDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveEvidenceRefDto>;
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
  StaffWorkLeaveEvidenceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveEvidenceResponseDtoBuilder();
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
