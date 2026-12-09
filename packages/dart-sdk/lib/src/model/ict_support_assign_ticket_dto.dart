//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_assign_ticket_dto.g.dart';

/// IctSupportAssignTicketDto
///
/// Properties:
/// * [intentId] - Client intent id for this assignment
/// * [assigneeId] - Technician to assign (user id)
/// * [version] - Ticket version the caller last read (compare-and-set)
@BuiltValue()
abstract class IctSupportAssignTicketDto
    implements
        Built<IctSupportAssignTicketDto, IctSupportAssignTicketDtoBuilder> {
  /// Client intent id for this assignment
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Technician to assign (user id)
  @BuiltValueField(wireName: r'assignee_id')
  String get assigneeId;

  /// Ticket version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'version')
  int get version;

  IctSupportAssignTicketDto._();

  factory IctSupportAssignTicketDto([
    void updates(IctSupportAssignTicketDtoBuilder b),
  ]) = _$IctSupportAssignTicketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportAssignTicketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportAssignTicketDto> get serializer =>
      _$IctSupportAssignTicketDtoSerializer();
}

class _$IctSupportAssignTicketDtoSerializer
    implements PrimitiveSerializer<IctSupportAssignTicketDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportAssignTicketDto,
    _$IctSupportAssignTicketDto,
  ];

  @override
  final String wireName = r'IctSupportAssignTicketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportAssignTicketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assignee_id';
    yield serializers.serialize(
      object.assigneeId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportAssignTicketDto object, {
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
    required IctSupportAssignTicketDtoBuilder result,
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
        case r'assignee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assigneeId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportAssignTicketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportAssignTicketDtoBuilder();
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
