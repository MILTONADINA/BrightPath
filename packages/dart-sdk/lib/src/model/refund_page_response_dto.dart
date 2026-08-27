//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/refund_page_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'refund_page_response_dto.g.dart';

/// RefundPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RefundPageResponseDto
    implements Built<RefundPageResponseDto, RefundPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RefundPageItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  RefundPageResponseDto._();

  factory RefundPageResponseDto([
    void updates(RefundPageResponseDtoBuilder b),
  ]) = _$RefundPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RefundPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RefundPageResponseDto> get serializer =>
      _$RefundPageResponseDtoSerializer();
}

class _$RefundPageResponseDtoSerializer
    implements PrimitiveSerializer<RefundPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    RefundPageResponseDto,
    _$RefundPageResponseDto,
  ];

  @override
  final String wireName = r'RefundPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RefundPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RefundPageItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceGenerationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RefundPageResponseDto object, {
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
    required RefundPageResponseDtoBuilder result,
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
                      FullType(RefundPageItemDto),
                    ]),
                  )
                  as BuiltList<RefundPageItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceGenerationPageMetaDto),
                  )
                  as FinanceGenerationPageMetaDto;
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
  RefundPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RefundPageResponseDtoBuilder();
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
