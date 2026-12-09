//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_grader_attempt_file_dto.g.dart';

/// LmsAssignmentJourneyGraderAttemptFileDto
///
/// Properties:
/// * [fileId]
/// * [state]
@BuiltValue()
abstract class LmsAssignmentJourneyGraderAttemptFileDto
    implements
        Built<
          LmsAssignmentJourneyGraderAttemptFileDto,
          LmsAssignmentJourneyGraderAttemptFileDtoBuilder
        > {
  @BuiltValueField(wireName: r'fileId')
  String get fileId;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyGraderAttemptFileDtoStateEnum get state;
  // enum stateEnum {  RESERVED,  TRANSFERRED,  SCANNING,  QUARANTINED,  USABLE,  REJECTED,  UNKNOWN,  };

  LmsAssignmentJourneyGraderAttemptFileDto._();

  factory LmsAssignmentJourneyGraderAttemptFileDto([
    void updates(LmsAssignmentJourneyGraderAttemptFileDtoBuilder b),
  ]) = _$LmsAssignmentJourneyGraderAttemptFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyGraderAttemptFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyGraderAttemptFileDto> get serializer =>
      _$LmsAssignmentJourneyGraderAttemptFileDtoSerializer();
}

class _$LmsAssignmentJourneyGraderAttemptFileDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyGraderAttemptFileDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyGraderAttemptFileDto,
    _$LmsAssignmentJourneyGraderAttemptFileDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyGraderAttemptFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyGraderAttemptFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fileId';
    yield serializers.serialize(
      object.fileId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyGraderAttemptFileDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyGraderAttemptFileDto object, {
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
    required LmsAssignmentJourneyGraderAttemptFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyGraderAttemptFileDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyGraderAttemptFileDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyGraderAttemptFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyGraderAttemptFileDtoBuilder();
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

class LmsAssignmentJourneyGraderAttemptFileDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum RESERVED =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'TRANSFERRED')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum TRANSFERRED =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_TRANSFERRED;
  @BuiltValueEnumConst(wireName: r'SCANNING')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum SCANNING =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_SCANNING;
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum QUARANTINED =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_QUARANTINED;
  @BuiltValueEnumConst(wireName: r'USABLE')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum USABLE =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_USABLE;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum REJECTED =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum UNKNOWN =
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnum_UNKNOWN;

  static Serializer<LmsAssignmentJourneyGraderAttemptFileDtoStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnumSerializer;

  const LmsAssignmentJourneyGraderAttemptFileDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyGraderAttemptFileDtoStateEnum>
  get values => _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnumValues;
  static LmsAssignmentJourneyGraderAttemptFileDtoStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyGraderAttemptFileDtoStateEnumValueOf(name);
}
