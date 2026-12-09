//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_announcement_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_announcement_history_dto.g.dart';

/// DurableProcessAnnouncementHistoryDto
///
/// Properties:
/// * [data]
/// * [nextBeforeVersion]
@BuiltValue()
abstract class DurableProcessAnnouncementHistoryDto
    implements
        Built<
          DurableProcessAnnouncementHistoryDto,
          DurableProcessAnnouncementHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<DurableProcessAnnouncementVersionDto> get data;

  @BuiltValueField(wireName: r'next_before_version')
  num? get nextBeforeVersion;

  DurableProcessAnnouncementHistoryDto._();

  factory DurableProcessAnnouncementHistoryDto([
    void updates(DurableProcessAnnouncementHistoryDtoBuilder b),
  ]) = _$DurableProcessAnnouncementHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAnnouncementHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAnnouncementHistoryDto> get serializer =>
      _$DurableProcessAnnouncementHistoryDtoSerializer();
}

class _$DurableProcessAnnouncementHistoryDtoSerializer
    implements PrimitiveSerializer<DurableProcessAnnouncementHistoryDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAnnouncementHistoryDto,
    _$DurableProcessAnnouncementHistoryDto,
  ];

  @override
  final String wireName = r'DurableProcessAnnouncementHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAnnouncementHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(DurableProcessAnnouncementVersionDto),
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
    DurableProcessAnnouncementHistoryDto object, {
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
    required DurableProcessAnnouncementHistoryDtoBuilder result,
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
                      FullType(DurableProcessAnnouncementVersionDto),
                    ]),
                  )
                  as BuiltList<DurableProcessAnnouncementVersionDto>;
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
  DurableProcessAnnouncementHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAnnouncementHistoryDtoBuilder();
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
