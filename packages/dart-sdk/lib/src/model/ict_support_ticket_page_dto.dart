//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ict_support_ticket_dto.dart';
import 'package:brightpath_api/src/model/ict_support_cursor_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_ticket_page_dto.g.dart';

/// IctSupportTicketPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class IctSupportTicketPageDto
    implements Built<IctSupportTicketPageDto, IctSupportTicketPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<IctSupportTicketDto> get data;

  @BuiltValueField(wireName: r'meta')
  IctSupportCursorMetaDto get meta;

  IctSupportTicketPageDto._();

  factory IctSupportTicketPageDto([
    void updates(IctSupportTicketPageDtoBuilder b),
  ]) = _$IctSupportTicketPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportTicketPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportTicketPageDto> get serializer =>
      _$IctSupportTicketPageDtoSerializer();
}

class _$IctSupportTicketPageDtoSerializer
    implements PrimitiveSerializer<IctSupportTicketPageDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportTicketPageDto,
    _$IctSupportTicketPageDto,
  ];

  @override
  final String wireName = r'IctSupportTicketPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportTicketPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(IctSupportTicketDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IctSupportCursorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportTicketPageDto object, {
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
    required IctSupportTicketPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IctSupportTicketDto),
                    ]),
                  )
                  as BuiltList<IctSupportTicketDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IctSupportCursorMetaDto),
                  )
                  as IctSupportCursorMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportTicketPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportTicketPageDtoBuilder();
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
