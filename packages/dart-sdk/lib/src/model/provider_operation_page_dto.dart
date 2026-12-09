//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_operation_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_operation_page_dto.g.dart';

/// ProviderOperationPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ProviderOperationPageDto
    implements
        Built<ProviderOperationPageDto, ProviderOperationPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProviderOperationViewDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ProviderOperationPageDto._();

  factory ProviderOperationPageDto([
    void updates(ProviderOperationPageDtoBuilder b),
  ]) = _$ProviderOperationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderOperationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderOperationPageDto> get serializer =>
      _$ProviderOperationPageDtoSerializer();
}

class _$ProviderOperationPageDtoSerializer
    implements PrimitiveSerializer<ProviderOperationPageDto> {
  @override
  final Iterable<Type> types = const [
    ProviderOperationPageDto,
    _$ProviderOperationPageDto,
  ];

  @override
  final String wireName = r'ProviderOperationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderOperationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderOperationViewDto),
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
    ProviderOperationPageDto object, {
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
    required ProviderOperationPageDtoBuilder result,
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
                      FullType(ProviderOperationViewDto),
                    ]),
                  )
                  as BuiltList<ProviderOperationViewDto>;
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
  ProviderOperationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderOperationPageDtoBuilder();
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
