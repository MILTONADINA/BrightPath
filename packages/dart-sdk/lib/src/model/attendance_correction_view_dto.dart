//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_correction_view_dto.g.dart';

/// AttendanceCorrectionViewDto
///
/// Properties:
/// * [correctionId]
/// * [commitId]
/// * [learnerId]
/// * [intentId]
/// * [versionNo] - 2 for the first correction (the commit mark is version 1)
/// * [status]
/// * [reason]
/// * [policyVersionId]
/// * [correctedBy]
/// * [correctedAt]
@BuiltValue()
abstract class AttendanceCorrectionViewDto
    implements
        Built<AttendanceCorrectionViewDto, AttendanceCorrectionViewDtoBuilder> {
  @BuiltValueField(wireName: r'correction_id')
  String get correctionId;

  @BuiltValueField(wireName: r'commit_id')
  String get commitId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// 2 for the first correction (the commit mark is version 1)
  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'corrected_by')
  String get correctedBy;

  @BuiltValueField(wireName: r'corrected_at')
  DateTime get correctedAt;

  AttendanceCorrectionViewDto._();

  factory AttendanceCorrectionViewDto([
    void updates(AttendanceCorrectionViewDtoBuilder b),
  ]) = _$AttendanceCorrectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceCorrectionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceCorrectionViewDto> get serializer =>
      _$AttendanceCorrectionViewDtoSerializer();
}

class _$AttendanceCorrectionViewDtoSerializer
    implements PrimitiveSerializer<AttendanceCorrectionViewDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceCorrectionViewDto,
    _$AttendanceCorrectionViewDto,
  ];

  @override
  final String wireName = r'AttendanceCorrectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceCorrectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction_id';
    yield serializers.serialize(
      object.correctionId,
      specifiedType: const FullType(String),
    );
    yield r'commit_id';
    yield serializers.serialize(
      object.commitId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'corrected_by';
    yield serializers.serialize(
      object.correctedBy,
      specifiedType: const FullType(String),
    );
    yield r'corrected_at';
    yield serializers.serialize(
      object.correctedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceCorrectionViewDto object, {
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
    required AttendanceCorrectionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionId = valueDes;
          break;
        case r'commit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.commitId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'corrected_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctedBy = valueDes;
          break;
        case r'corrected_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.correctedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceCorrectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceCorrectionViewDtoBuilder();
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
