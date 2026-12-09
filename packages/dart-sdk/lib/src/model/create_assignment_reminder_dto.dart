//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_assignment_reminder_dto.g.dart';

/// CreateAssignmentReminderDto
///
/// Properties:
/// * [reminderType]
/// * [daysOffset] - Days relative to the due date (signed).
/// * [messageTemplate] - Notification body template.
/// * [isEnabled] - Whether the rule fires.
@BuiltValue()
abstract class CreateAssignmentReminderDto
    implements
        Built<CreateAssignmentReminderDto, CreateAssignmentReminderDtoBuilder> {
  @BuiltValueField(wireName: r'reminder_type')
  CreateAssignmentReminderDtoReminderTypeEnum get reminderType;
  // enum reminderTypeEnum {  before_due,  after_due,  not_started,  in_progress,  custom,  };

  /// Days relative to the due date (signed).
  @BuiltValueField(wireName: r'days_offset')
  num get daysOffset;

  /// Notification body template.
  @BuiltValueField(wireName: r'message_template')
  String? get messageTemplate;

  /// Whether the rule fires.
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  CreateAssignmentReminderDto._();

  factory CreateAssignmentReminderDto([
    void updates(CreateAssignmentReminderDtoBuilder b),
  ]) = _$CreateAssignmentReminderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAssignmentReminderDtoBuilder b) =>
      b..isEnabled = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAssignmentReminderDto> get serializer =>
      _$CreateAssignmentReminderDtoSerializer();
}

class _$CreateAssignmentReminderDtoSerializer
    implements PrimitiveSerializer<CreateAssignmentReminderDto> {
  @override
  final Iterable<Type> types = const [
    CreateAssignmentReminderDto,
    _$CreateAssignmentReminderDto,
  ];

  @override
  final String wireName = r'CreateAssignmentReminderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAssignmentReminderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reminder_type';
    yield serializers.serialize(
      object.reminderType,
      specifiedType: const FullType(
        CreateAssignmentReminderDtoReminderTypeEnum,
      ),
    );
    yield r'days_offset';
    yield serializers.serialize(
      object.daysOffset,
      specifiedType: const FullType(num),
    );
    if (object.messageTemplate != null) {
      yield r'message_template';
      yield serializers.serialize(
        object.messageTemplate,
        specifiedType: const FullType(String),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAssignmentReminderDto object, {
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
    required CreateAssignmentReminderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reminder_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateAssignmentReminderDtoReminderTypeEnum,
                    ),
                  )
                  as CreateAssignmentReminderDtoReminderTypeEnum;
          result.reminderType = valueDes;
          break;
        case r'days_offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.daysOffset = valueDes;
          break;
        case r'message_template':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageTemplate = valueDes;
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAssignmentReminderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAssignmentReminderDtoBuilder();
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

class CreateAssignmentReminderDtoReminderTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_due')
  static const CreateAssignmentReminderDtoReminderTypeEnum beforeDue =
      _$createAssignmentReminderDtoReminderTypeEnum_beforeDue;
  @BuiltValueEnumConst(wireName: r'after_due')
  static const CreateAssignmentReminderDtoReminderTypeEnum afterDue =
      _$createAssignmentReminderDtoReminderTypeEnum_afterDue;
  @BuiltValueEnumConst(wireName: r'not_started')
  static const CreateAssignmentReminderDtoReminderTypeEnum notStarted =
      _$createAssignmentReminderDtoReminderTypeEnum_notStarted;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const CreateAssignmentReminderDtoReminderTypeEnum inProgress =
      _$createAssignmentReminderDtoReminderTypeEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'custom')
  static const CreateAssignmentReminderDtoReminderTypeEnum custom =
      _$createAssignmentReminderDtoReminderTypeEnum_custom;

  static Serializer<CreateAssignmentReminderDtoReminderTypeEnum>
  get serializer => _$createAssignmentReminderDtoReminderTypeEnumSerializer;

  const CreateAssignmentReminderDtoReminderTypeEnum._(String name)
    : super(name);

  static BuiltSet<CreateAssignmentReminderDtoReminderTypeEnum> get values =>
      _$createAssignmentReminderDtoReminderTypeEnumValues;
  static CreateAssignmentReminderDtoReminderTypeEnum valueOf(String name) =>
      _$createAssignmentReminderDtoReminderTypeEnumValueOf(name);
}
