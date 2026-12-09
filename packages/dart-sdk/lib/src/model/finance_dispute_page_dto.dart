//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_dispute_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_dispute_page_dto.g.dart';

/// FinanceDisputePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [complete] - True on the last page
@BuiltValue()
abstract class FinanceDisputePageDto
    implements Built<FinanceDisputePageDto, FinanceDisputePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceDisputeResponseDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True on the last page
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceDisputePageDto._();

  factory FinanceDisputePageDto([
    void updates(FinanceDisputePageDtoBuilder b),
  ]) = _$FinanceDisputePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDisputePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDisputePageDto> get serializer =>
      _$FinanceDisputePageDtoSerializer();
}

class _$FinanceDisputePageDtoSerializer
    implements PrimitiveSerializer<FinanceDisputePageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDisputePageDto,
    _$FinanceDisputePageDto,
  ];

  @override
  final String wireName = r'FinanceDisputePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDisputePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceDisputeResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDisputePageDto object, {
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
    required FinanceDisputePageDtoBuilder result,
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
                      FullType(FinanceDisputeResponseDto),
                    ]),
                  )
                  as BuiltList<FinanceDisputeResponseDto>;
          result.data.replace(valueDes);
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
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDisputePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDisputePageDtoBuilder();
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
