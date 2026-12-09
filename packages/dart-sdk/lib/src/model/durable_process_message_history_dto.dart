//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_message_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_message_history_dto.g.dart';

/// DurableProcessMessageHistoryDto
///
/// Properties:
/// * [data]
/// * [nextBeforeVersion]
@BuiltValue()
abstract class DurableProcessMessageHistoryDto
    implements
        Built<
          DurableProcessMessageHistoryDto,
          DurableProcessMessageHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<DurableProcessMessageVersionDto> get data;

  @BuiltValueField(wireName: r'next_before_version')
  num? get nextBeforeVersion;

  DurableProcessMessageHistoryDto._();

  factory DurableProcessMessageHistoryDto([
    void updates(DurableProcessMessageHistoryDtoBuilder b),
  ]) = _$DurableProcessMessageHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessMessageHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessMessageHistoryDto> get serializer =>
      _$DurableProcessMessageHistoryDtoSerializer();
}

class _$DurableProcessMessageHistoryDtoSerializer
    implements PrimitiveSerializer<DurableProcessMessageHistoryDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessMessageHistoryDto,
    _$DurableProcessMessageHistoryDto,
  ];

  @override
  final String wireName = r'DurableProcessMessageHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessMessageHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessMessageVersionDto),
      ]),
    );
    if (object.nextBeforeVersion != null) {
      yield r'next_before_version';
      yield serializers.serialize(
        object.nextBeforeVersion,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessMessageHistoryDto object, {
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
    required DurableProcessMessageHistoryDtoBuilder result,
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
                      FullType(DurableProcessMessageVersionDto),
                    ]),
                  )
                  as BuiltList<DurableProcessMessageVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'next_before_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextBeforeVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessMessageHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessMessageHistoryDtoBuilder();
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
