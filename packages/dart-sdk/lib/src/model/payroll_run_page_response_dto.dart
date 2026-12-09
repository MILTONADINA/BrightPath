//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_run_list_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_page_response_dto.g.dart';

/// PayrollRunPageResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class PayrollRunPageResponseDto
    implements
        Built<PayrollRunPageResponseDto, PayrollRunPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<PayrollRunListItemResponseDto> get items;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  PayrollRunPageResponseDto._();

  factory PayrollRunPageResponseDto([
    void updates(PayrollRunPageResponseDtoBuilder b),
  ]) = _$PayrollRunPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunPageResponseDto> get serializer =>
      _$PayrollRunPageResponseDtoSerializer();
}

class _$PayrollRunPageResponseDtoSerializer
    implements PrimitiveSerializer<PayrollRunPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunPageResponseDto,
    _$PayrollRunPageResponseDto,
  ];

  @override
  final String wireName = r'PayrollRunPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollRunListItemResponseDto),
      ]),
    );
    yield r'nextCursor';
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
    PayrollRunPageResponseDto object, {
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
    required PayrollRunPageResponseDtoBuilder result,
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
                      FullType(PayrollRunListItemResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollRunListItemResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'nextCursor':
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
  PayrollRunPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunPageResponseDtoBuilder();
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
