//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_assessment_reply_summary_dto.g.dart';

/// StaffWorkLeaveAssessmentReplySummaryDto
///
/// Properties:
/// * [version]
/// * [kind]
/// * [body]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeaveAssessmentReplySummaryDto
    implements
        Built<
          StaffWorkLeaveAssessmentReplySummaryDto,
          StaffWorkLeaveAssessmentReplySummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeaveAssessmentReplySummaryDto._();

  factory StaffWorkLeaveAssessmentReplySummaryDto([
    void updates(StaffWorkLeaveAssessmentReplySummaryDtoBuilder b),
  ]) = _$StaffWorkLeaveAssessmentReplySummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveAssessmentReplySummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveAssessmentReplySummaryDto> get serializer =>
      _$StaffWorkLeaveAssessmentReplySummaryDtoSerializer();
}

class _$StaffWorkLeaveAssessmentReplySummaryDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveAssessmentReplySummaryDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveAssessmentReplySummaryDto,
    _$StaffWorkLeaveAssessmentReplySummaryDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveAssessmentReplySummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveAssessmentReplySummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveAssessmentReplySummaryDto object, {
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
    required StaffWorkLeaveAssessmentReplySummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveAssessmentReplySummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveAssessmentReplySummaryDtoBuilder();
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
