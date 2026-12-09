//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/create_assignment_reminder_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_assignment_reminders_dto.g.dart';

/// CreateAssignmentRemindersDto
///
/// Properties:
/// * [reminders]
@BuiltValue()
abstract class CreateAssignmentRemindersDto
    implements
        Built<
          CreateAssignmentRemindersDto,
          CreateAssignmentRemindersDtoBuilder
        > {
  @BuiltValueField(wireName: r'reminders')
  BuiltList<CreateAssignmentReminderDto> get reminders;

  CreateAssignmentRemindersDto._();

  factory CreateAssignmentRemindersDto([
    void updates(CreateAssignmentRemindersDtoBuilder b),
  ]) = _$CreateAssignmentRemindersDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAssignmentRemindersDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAssignmentRemindersDto> get serializer =>
      _$CreateAssignmentRemindersDtoSerializer();
}

class _$CreateAssignmentRemindersDtoSerializer
    implements PrimitiveSerializer<CreateAssignmentRemindersDto> {
  @override
  final Iterable<Type> types = const [
    CreateAssignmentRemindersDto,
    _$CreateAssignmentRemindersDto,
  ];

  @override
  final String wireName = r'CreateAssignmentRemindersDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAssignmentRemindersDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reminders';
    yield serializers.serialize(
      object.reminders,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateAssignmentReminderDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAssignmentRemindersDto object, {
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
    required CreateAssignmentRemindersDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reminders':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateAssignmentReminderDto),
                    ]),
                  )
                  as BuiltList<CreateAssignmentReminderDto>;
          result.reminders.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAssignmentRemindersDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAssignmentRemindersDtoBuilder();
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
