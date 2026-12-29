//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/invoice_list_page_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/invoice_list_page_meta_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'invoice_list_page_response_dto.g.dart';

/// InvoiceListPageResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InvoiceListPageResponseDto
    implements
        Built<InvoiceListPageResponseDto, InvoiceListPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<InvoiceListPageItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  InvoiceListPageMetaResponseDto get meta;

  InvoiceListPageResponseDto._();

  factory InvoiceListPageResponseDto(
          [void updates(InvoiceListPageResponseDtoBuilder b)]) =
      _$InvoiceListPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InvoiceListPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InvoiceListPageResponseDto> get serializer =>
      _$InvoiceListPageResponseDtoSerializer();
}

class _$InvoiceListPageResponseDtoSerializer
    implements PrimitiveSerializer<InvoiceListPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    InvoiceListPageResponseDto,
    _$InvoiceListPageResponseDto
  ];

  @override
  final String wireName = r'InvoiceListPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InvoiceListPageResponseDto object, {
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
      specifiedType:
          const FullType(BuiltList, [FullType(InvoiceListPageItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InvoiceListPageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InvoiceListPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required InvoiceListPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(InvoiceListPageItemDto)]),
          ) as BuiltList<InvoiceListPageItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InvoiceListPageMetaResponseDto),
          ) as InvoiceListPageMetaResponseDto;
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
  InvoiceListPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InvoiceListPageResponseDtoBuilder();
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
