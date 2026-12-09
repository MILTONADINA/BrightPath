//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_ticket_category.dart';
import 'package:brightpath_api/src/model/ict_ticket_priority.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_create_ticket_dto.g.dart';

/// IctSupportCreateTicketDto
///
/// Properties:
/// * [intentId] - Client-generated intent id (UUID). Retries reuse it; the server returns the first outcome.
/// * [title] - Short title. Do not paste passwords or codes.
/// * [description] - Minimum-necessary description. Secret-shaped content is redacted before it is stored.
/// * [category]
/// * [priority]
@BuiltValue()
abstract class IctSupportCreateTicketDto
    implements
        Built<IctSupportCreateTicketDto, IctSupportCreateTicketDtoBuilder> {
  /// Client-generated intent id (UUID). Retries reuse it; the server returns the first outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Short title. Do not paste passwords or codes.
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Minimum-necessary description. Secret-shaped content is redacted before it is stored.
  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'category')
  IctTicketCategory get category;
  // enum categoryEnum {  hardware,  software,  network,  email,  security,  account,  other,  };

  @BuiltValueField(wireName: r'priority')
  IctTicketPriority get priority;
  // enum priorityEnum {  low,  normal,  high,  critical,  };

  IctSupportCreateTicketDto._();

  factory IctSupportCreateTicketDto([
    void updates(IctSupportCreateTicketDtoBuilder b),
  ]) = _$IctSupportCreateTicketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportCreateTicketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportCreateTicketDto> get serializer =>
      _$IctSupportCreateTicketDtoSerializer();
}

class _$IctSupportCreateTicketDtoSerializer
    implements PrimitiveSerializer<IctSupportCreateTicketDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportCreateTicketDto,
    _$IctSupportCreateTicketDto,
  ];

  @override
  final String wireName = r'IctSupportCreateTicketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportCreateTicketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(IctTicketCategory),
    );
    yield r'priority';
    yield serializers.serialize(
      object.priority,
      specifiedType: const FullType(IctTicketPriority),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportCreateTicketDto object, {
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
    required IctSupportCreateTicketDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketCategory),
                  )
                  as IctTicketCategory;
          result.category = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctTicketPriority),
                  )
                  as IctTicketPriority;
          result.priority = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportCreateTicketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportCreateTicketDtoBuilder();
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
