//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/ict_support_content_notice_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_support_ticket_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_ticket_mutation_dto.g.dart';

/// IctSupportTicketMutationDto
///
/// Properties:
/// * [ticket]
/// * [notices]
/// * [replayed] - True when this response replays the first outcome of the same intent
@BuiltValue()
abstract class IctSupportTicketMutationDto
    implements
        Built<IctSupportTicketMutationDto, IctSupportTicketMutationDtoBuilder> {
  @BuiltValueField(wireName: r'ticket')
  IctSupportTicketDto get ticket;

  @BuiltValueField(wireName: r'notices')
  BuiltList<IctSupportContentNoticeDto> get notices;

  /// True when this response replays the first outcome of the same intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  IctSupportTicketMutationDto._();

  factory IctSupportTicketMutationDto([
    void updates(IctSupportTicketMutationDtoBuilder b),
  ]) = _$IctSupportTicketMutationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportTicketMutationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportTicketMutationDto> get serializer =>
      _$IctSupportTicketMutationDtoSerializer();
}

class _$IctSupportTicketMutationDtoSerializer
    implements PrimitiveSerializer<IctSupportTicketMutationDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportTicketMutationDto,
    _$IctSupportTicketMutationDto,
  ];

  @override
  final String wireName = r'IctSupportTicketMutationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportTicketMutationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ticket';
    yield serializers.serialize(
      object.ticket,
      specifiedType: const FullType(IctSupportTicketDto),
    );
    yield r'notices';
    yield serializers.serialize(
      object.notices,
      specifiedType: const FullType(BuiltList, [
        FullType(IctSupportContentNoticeDto),
      ]),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportTicketMutationDto object, {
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
    required IctSupportTicketMutationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ticket':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctSupportTicketDto),
                  )
                  as IctSupportTicketDto;
          result.ticket.replace(valueDes);
          break;
        case r'notices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IctSupportContentNoticeDto),
                    ]),
                  )
                  as BuiltList<IctSupportContentNoticeDto>;
          result.notices.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportTicketMutationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportTicketMutationDtoBuilder();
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
