//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_reminder_dto.g.dart';

/// CreateReminderDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [dueWork] - Due work the reminder is for
/// * [recipientUserId] - Consented recipient user
@BuiltValue()
abstract class CreateReminderDto
    implements Built<CreateReminderDto, CreateReminderDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Due work the reminder is for
  @BuiltValueField(wireName: r'due_work')
  CreateReminderDtoDueWorkEnum get dueWork;
  // enum dueWorkEnum {  progress_report,  thesis_draft,  thesis_submission,  examiner_review,  };

  /// Consented recipient user
  @BuiltValueField(wireName: r'recipient_user_id')
  String get recipientUserId;

  CreateReminderDto._();

  factory CreateReminderDto([void updates(CreateReminderDtoBuilder b)]) =
      _$CreateReminderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReminderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReminderDto> get serializer =>
      _$CreateReminderDtoSerializer();
}

class _$CreateReminderDtoSerializer
    implements PrimitiveSerializer<CreateReminderDto> {
  @override
  final Iterable<Type> types = const [CreateReminderDto, _$CreateReminderDto];

  @override
  final String wireName = r'CreateReminderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReminderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'due_work';
    yield serializers.serialize(
      object.dueWork,
      specifiedType: const FullType(CreateReminderDtoDueWorkEnum),
    );
    yield r'recipient_user_id';
    yield serializers.serialize(
      object.recipientUserId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReminderDto object, {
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
    required CreateReminderDtoBuilder result,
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
        case r'due_work':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateReminderDtoDueWorkEnum),
                  )
                  as CreateReminderDtoDueWorkEnum;
          result.dueWork = valueDes;
          break;
        case r'recipient_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateReminderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReminderDtoBuilder();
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

class CreateReminderDtoDueWorkEnum extends EnumClass {
  /// Due work the reminder is for
  @BuiltValueEnumConst(wireName: r'progress_report')
  static const CreateReminderDtoDueWorkEnum progressReport =
      _$createReminderDtoDueWorkEnum_progressReport;

  /// Due work the reminder is for
  @BuiltValueEnumConst(wireName: r'thesis_draft')
  static const CreateReminderDtoDueWorkEnum thesisDraft =
      _$createReminderDtoDueWorkEnum_thesisDraft;

  /// Due work the reminder is for
  @BuiltValueEnumConst(wireName: r'thesis_submission')
  static const CreateReminderDtoDueWorkEnum thesisSubmission =
      _$createReminderDtoDueWorkEnum_thesisSubmission;

  /// Due work the reminder is for
  @BuiltValueEnumConst(wireName: r'examiner_review')
  static const CreateReminderDtoDueWorkEnum examinerReview =
      _$createReminderDtoDueWorkEnum_examinerReview;

  static Serializer<CreateReminderDtoDueWorkEnum> get serializer =>
      _$createReminderDtoDueWorkEnumSerializer;

  const CreateReminderDtoDueWorkEnum._(String name) : super(name);

  static BuiltSet<CreateReminderDtoDueWorkEnum> get values =>
      _$createReminderDtoDueWorkEnumValues;
  static CreateReminderDtoDueWorkEnum valueOf(String name) =>
      _$createReminderDtoDueWorkEnumValueOf(name);
}
