//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_waiver_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_waiver_page_dto.g.dart';

/// FinanceWaiverPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [complete] - True on the last page
@BuiltValue()
abstract class FinanceWaiverPageDto
    implements Built<FinanceWaiverPageDto, FinanceWaiverPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceWaiverResponseDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True on the last page
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceWaiverPageDto._();

  factory FinanceWaiverPageDto([void updates(FinanceWaiverPageDtoBuilder b)]) =
      _$FinanceWaiverPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceWaiverPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceWaiverPageDto> get serializer =>
      _$FinanceWaiverPageDtoSerializer();
}

class _$FinanceWaiverPageDtoSerializer
    implements PrimitiveSerializer<FinanceWaiverPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceWaiverPageDto,
    _$FinanceWaiverPageDto,
  ];

  @override
  final String wireName = r'FinanceWaiverPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceWaiverPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceWaiverResponseDto),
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
    FinanceWaiverPageDto object, {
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
    required FinanceWaiverPageDtoBuilder result,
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
                      FullType(FinanceWaiverResponseDto),
                    ]),
                  )
                  as BuiltList<FinanceWaiverResponseDto>;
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
  FinanceWaiverPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceWaiverPageDtoBuilder();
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
