//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_notice_acknowledgement_dto.g.dart';

/// WorkLeaveNoticeAcknowledgementDto
///
/// Properties:
/// * [intentId]
/// * [kind]
@BuiltValue()
abstract class WorkLeaveNoticeAcknowledgementDto
    implements
        Built<
          WorkLeaveNoticeAcknowledgementDto,
          WorkLeaveNoticeAcknowledgementDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  WorkLeaveNoticeAcknowledgementDtoKindEnum get kind;
  // enum kindEnum {  ACKNOWLEDGED,  ACCEPTED,  };

  WorkLeaveNoticeAcknowledgementDto._();

  factory WorkLeaveNoticeAcknowledgementDto([
    void updates(WorkLeaveNoticeAcknowledgementDtoBuilder b),
  ]) = _$WorkLeaveNoticeAcknowledgementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveNoticeAcknowledgementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveNoticeAcknowledgementDto> get serializer =>
      _$WorkLeaveNoticeAcknowledgementDtoSerializer();
}

class _$WorkLeaveNoticeAcknowledgementDtoSerializer
    implements PrimitiveSerializer<WorkLeaveNoticeAcknowledgementDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveNoticeAcknowledgementDto,
    _$WorkLeaveNoticeAcknowledgementDto,
  ];

  @override
  final String wireName = r'WorkLeaveNoticeAcknowledgementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveNoticeAcknowledgementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(WorkLeaveNoticeAcknowledgementDtoKindEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveNoticeAcknowledgementDto object, {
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
    required WorkLeaveNoticeAcknowledgementDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveNoticeAcknowledgementDtoKindEnum,
                    ),
                  )
                  as WorkLeaveNoticeAcknowledgementDtoKindEnum;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveNoticeAcknowledgementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveNoticeAcknowledgementDtoBuilder();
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

class WorkLeaveNoticeAcknowledgementDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACKNOWLEDGED')
  static const WorkLeaveNoticeAcknowledgementDtoKindEnum ACKNOWLEDGED =
      _$workLeaveNoticeAcknowledgementDtoKindEnum_ACKNOWLEDGED;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const WorkLeaveNoticeAcknowledgementDtoKindEnum ACCEPTED =
      _$workLeaveNoticeAcknowledgementDtoKindEnum_ACCEPTED;

  static Serializer<WorkLeaveNoticeAcknowledgementDtoKindEnum> get serializer =>
      _$workLeaveNoticeAcknowledgementDtoKindEnumSerializer;

  const WorkLeaveNoticeAcknowledgementDtoKindEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveNoticeAcknowledgementDtoKindEnum> get values =>
      _$workLeaveNoticeAcknowledgementDtoKindEnumValues;
  static WorkLeaveNoticeAcknowledgementDtoKindEnum valueOf(String name) =>
      _$workLeaveNoticeAcknowledgementDtoKindEnumValueOf(name);
}
