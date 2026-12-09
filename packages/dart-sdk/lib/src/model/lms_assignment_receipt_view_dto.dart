//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_receipt_view_dto.g.dart';

/// LmsAssignmentReceiptViewDto
///
/// Properties:
/// * [id]
/// * [attemptVersionId]
/// * [receivedAt]
/// * [localValue]
/// * [tzName]
/// * [tzCalendarVersion]
/// * [clientCapturedAt]
/// * [policyVersion]
/// * [assignmentVersion]
@BuiltValue()
abstract class LmsAssignmentReceiptViewDto
    implements
        Built<LmsAssignmentReceiptViewDto, LmsAssignmentReceiptViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'attempt_version_id')
  String get attemptVersionId;

  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  @BuiltValueField(wireName: r'local_value')
  String get localValue;

  @BuiltValueField(wireName: r'tz_name')
  String get tzName;

  @BuiltValueField(wireName: r'tz_calendar_version')
  String get tzCalendarVersion;

  @BuiltValueField(wireName: r'client_captured_at')
  DateTime? get clientCapturedAt;

  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'assignment_version')
  num get assignmentVersion;

  LmsAssignmentReceiptViewDto._();

  factory LmsAssignmentReceiptViewDto([
    void updates(LmsAssignmentReceiptViewDtoBuilder b),
  ]) = _$LmsAssignmentReceiptViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentReceiptViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentReceiptViewDto> get serializer =>
      _$LmsAssignmentReceiptViewDtoSerializer();
}

class _$LmsAssignmentReceiptViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentReceiptViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentReceiptViewDto,
    _$LmsAssignmentReceiptViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentReceiptViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentReceiptViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'attempt_version_id';
    yield serializers.serialize(
      object.attemptVersionId,
      specifiedType: const FullType(String),
    );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'local_value';
    yield serializers.serialize(
      object.localValue,
      specifiedType: const FullType(String),
    );
    yield r'tz_name';
    yield serializers.serialize(
      object.tzName,
      specifiedType: const FullType(String),
    );
    yield r'tz_calendar_version';
    yield serializers.serialize(
      object.tzCalendarVersion,
      specifiedType: const FullType(String),
    );
    yield r'client_captured_at';
    yield object.clientCapturedAt == null
        ? null
        : serializers.serialize(
            object.clientCapturedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'assignment_version';
    yield serializers.serialize(
      object.assignmentVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentReceiptViewDto object, {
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
    required LmsAssignmentReceiptViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'attempt_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptVersionId = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        case r'local_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localValue = valueDes;
          break;
        case r'tz_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tzName = valueDes;
          break;
        case r'tz_calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tzCalendarVersion = valueDes;
          break;
        case r'client_captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.clientCapturedAt = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'assignment_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.assignmentVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentReceiptViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentReceiptViewDtoBuilder();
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
