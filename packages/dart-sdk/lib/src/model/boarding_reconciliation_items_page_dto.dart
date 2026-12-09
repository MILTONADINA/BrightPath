//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/boarding_reconciliation_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_reconciliation_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_items_page_dto.g.dart';

/// BoardingReconciliationItemsPageDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BoardingReconciliationItemsPageDto
    implements
        Built<
          BoardingReconciliationItemsPageDto,
          BoardingReconciliationItemsPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<BoardingReconciliationItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  BoardingReconciliationPageMetaDto get meta;

  BoardingReconciliationItemsPageDto._();

  factory BoardingReconciliationItemsPageDto([
    void updates(BoardingReconciliationItemsPageDtoBuilder b),
  ]) = _$BoardingReconciliationItemsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationItemsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationItemsPageDto> get serializer =>
      _$BoardingReconciliationItemsPageDtoSerializer();
}

class _$BoardingReconciliationItemsPageDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationItemsPageDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationItemsPageDto,
    _$BoardingReconciliationItemsPageDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationItemsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationItemsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingReconciliationItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(BoardingReconciliationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationItemsPageDto object, {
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
    required BoardingReconciliationItemsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingReconciliationItemDto),
                    ]),
                  )
                  as BuiltList<BoardingReconciliationItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingReconciliationPageMetaDto,
                    ),
                  )
                  as BoardingReconciliationPageMetaDto;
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
  BoardingReconciliationItemsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationItemsPageDtoBuilder();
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
