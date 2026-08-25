//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_assignment_reminder_dto.g.dart';

/// UpdateAssignmentReminderDto
///
/// Properties:
/// * [reminderType]
/// * [daysOffset] - Days relative to the due date (signed).
/// * [messageTemplate] - Notification body template.
/// * [isEnabled] - Whether the rule fires.
@BuiltValue()
abstract class UpdateAssignmentReminderDto
    implements
        Built<UpdateAssignmentReminderDto, UpdateAssignmentReminderDtoBuilder> {
  @BuiltValueField(wireName: r'reminder_type')
  UpdateAssignmentReminderDtoReminderTypeEnum? get reminderType;
  // enum reminderTypeEnum {  before_due,  after_due,  not_started,  in_progress,  custom,  };

  /// Days relative to the due date (signed).
  @BuiltValueField(wireName: r'days_offset')
  num? get daysOffset;

  /// Notification body template.
  @BuiltValueField(wireName: r'message_template')
  String? get messageTemplate;

  /// Whether the rule fires.
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpdateAssignmentReminderDto._();

  factory UpdateAssignmentReminderDto([
    void updates(UpdateAssignmentReminderDtoBuilder b),
  ]) = _$UpdateAssignmentReminderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssignmentReminderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssignmentReminderDto> get serializer =>
      _$UpdateAssignmentReminderDtoSerializer();
}

class _$UpdateAssignmentReminderDtoSerializer
    implements PrimitiveSerializer<UpdateAssignmentReminderDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssignmentReminderDto,
    _$UpdateAssignmentReminderDto,
  ];

  @override
  final String wireName = r'UpdateAssignmentReminderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssignmentReminderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reminderType != null) {
      yield r'reminder_type';
      yield serializers.serialize(
        object.reminderType,
        specifiedType: const FullType(
          UpdateAssignmentReminderDtoReminderTypeEnum,
        ),
      );
    }
    if (object.daysOffset != null) {
      yield r'days_offset';
      yield serializers.serialize(
        object.daysOffset,
        specifiedType: const FullType(num),
      );
    }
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
    UpdateAssignmentReminderDto object, {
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
    required UpdateAssignmentReminderDtoBuilder result,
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
                      UpdateAssignmentReminderDtoReminderTypeEnum,
                    ),
                  )
                  as UpdateAssignmentReminderDtoReminderTypeEnum;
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
  UpdateAssignmentReminderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssignmentReminderDtoBuilder();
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

class UpdateAssignmentReminderDtoReminderTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'before_due')
  static const UpdateAssignmentReminderDtoReminderTypeEnum beforeDue =
      _$updateAssignmentReminderDtoReminderTypeEnum_beforeDue;
  @BuiltValueEnumConst(wireName: r'after_due')
  static const UpdateAssignmentReminderDtoReminderTypeEnum afterDue =
      _$updateAssignmentReminderDtoReminderTypeEnum_afterDue;
  @BuiltValueEnumConst(wireName: r'not_started')
  static const UpdateAssignmentReminderDtoReminderTypeEnum notStarted =
      _$updateAssignmentReminderDtoReminderTypeEnum_notStarted;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const UpdateAssignmentReminderDtoReminderTypeEnum inProgress =
      _$updateAssignmentReminderDtoReminderTypeEnum_inProgress;
  @BuiltValueEnumConst(wireName: r'custom')
  static const UpdateAssignmentReminderDtoReminderTypeEnum custom =
      _$updateAssignmentReminderDtoReminderTypeEnum_custom;

  static Serializer<UpdateAssignmentReminderDtoReminderTypeEnum>
  get serializer => _$updateAssignmentReminderDtoReminderTypeEnumSerializer;

  const UpdateAssignmentReminderDtoReminderTypeEnum._(String name)
    : super(name);

  static BuiltSet<UpdateAssignmentReminderDtoReminderTypeEnum> get values =>
      _$updateAssignmentReminderDtoReminderTypeEnumValues;
  static UpdateAssignmentReminderDtoReminderTypeEnum valueOf(String name) =>
      _$updateAssignmentReminderDtoReminderTypeEnumValueOf(name);
}
