//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_support_ticket_dto.g.dart';

/// UpdateSupportTicketDto
///
/// Properties:
/// * [status] - Ticket status
/// * [priority] - Priority
/// * [assignedTo] - Assigned to user ID
@BuiltValue()
abstract class UpdateSupportTicketDto
    implements Built<UpdateSupportTicketDto, UpdateSupportTicketDtoBuilder> {
  /// Ticket status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Priority
  @BuiltValueField(wireName: r'priority')
  String? get priority;

  /// Assigned to user ID
  @BuiltValueField(wireName: r'assigned_to')
  String? get assignedTo;

  UpdateSupportTicketDto._();

  factory UpdateSupportTicketDto([
    void updates(UpdateSupportTicketDtoBuilder b),
  ]) = _$UpdateSupportTicketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSupportTicketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSupportTicketDto> get serializer =>
      _$UpdateSupportTicketDtoSerializer();
}

class _$UpdateSupportTicketDtoSerializer
    implements PrimitiveSerializer<UpdateSupportTicketDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSupportTicketDto,
    _$UpdateSupportTicketDto,
  ];

  @override
  final String wireName = r'UpdateSupportTicketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSupportTicketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(String),
      );
    }
    if (object.assignedTo != null) {
      yield r'assigned_to';
      yield serializers.serialize(
        object.assignedTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSupportTicketDto object, {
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
    required UpdateSupportTicketDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priority = valueDes;
          break;
        case r'assigned_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSupportTicketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSupportTicketDtoBuilder();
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
