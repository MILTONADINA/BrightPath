//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'requisition_page_response_dto.g.dart';

/// RequisitionPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RequisitionPageResponseDto
    implements
        Built<RequisitionPageResponseDto, RequisitionPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  FinancePageMetaDto get meta;

  RequisitionPageResponseDto._();

  factory RequisitionPageResponseDto([
    void updates(RequisitionPageResponseDtoBuilder b),
  ]) = _$RequisitionPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequisitionPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequisitionPageResponseDto> get serializer =>
      _$RequisitionPageResponseDtoSerializer();
}

class _$RequisitionPageResponseDtoSerializer
    implements PrimitiveSerializer<RequisitionPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    RequisitionPageResponseDto,
    _$RequisitionPageResponseDto,
  ];

  @override
  final String wireName = r'RequisitionPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequisitionPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinancePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RequisitionPageResponseDto object, {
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
    required RequisitionPageResponseDtoBuilder result,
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
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinancePageMetaDto),
                  )
                  as FinancePageMetaDto;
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
  RequisitionPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequisitionPageResponseDtoBuilder();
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
