//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/received_disclosure_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'received_disclosure_page_dto.g.dart';

/// ReceivedDisclosurePageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ReceivedDisclosurePageDto
    implements
        Built<ReceivedDisclosurePageDto, ReceivedDisclosurePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ReceivedDisclosureDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ReceivedDisclosurePageDto._();

  factory ReceivedDisclosurePageDto([
    void updates(ReceivedDisclosurePageDtoBuilder b),
  ]) = _$ReceivedDisclosurePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReceivedDisclosurePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReceivedDisclosurePageDto> get serializer =>
      _$ReceivedDisclosurePageDtoSerializer();
}

class _$ReceivedDisclosurePageDtoSerializer
    implements PrimitiveSerializer<ReceivedDisclosurePageDto> {
  @override
  final Iterable<Type> types = const [
    ReceivedDisclosurePageDto,
    _$ReceivedDisclosurePageDto,
  ];

  @override
  final String wireName = r'ReceivedDisclosurePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReceivedDisclosurePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ReceivedDisclosureDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReceivedDisclosurePageDto object, {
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
    required ReceivedDisclosurePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ReceivedDisclosureDto),
                    ]),
                  )
                  as BuiltList<ReceivedDisclosureDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReceivedDisclosurePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReceivedDisclosurePageDtoBuilder();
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
