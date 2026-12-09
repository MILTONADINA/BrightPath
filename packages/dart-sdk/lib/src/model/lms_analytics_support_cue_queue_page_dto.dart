//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_analytics_support_cue_queue_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_support_cue_queue_page_dto.g.dart';

/// LmsAnalyticsSupportCueQueuePageDto
///
/// Properties:
/// * [rows]
/// * [nextCursor]
/// * [totalOpen]
@BuiltValue()
abstract class LmsAnalyticsSupportCueQueuePageDto
    implements
        Built<
          LmsAnalyticsSupportCueQueuePageDto,
          LmsAnalyticsSupportCueQueuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'rows')
  BuiltList<LmsAnalyticsSupportCueQueueRowDto> get rows;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'totalOpen')
  num get totalOpen;

  LmsAnalyticsSupportCueQueuePageDto._();

  factory LmsAnalyticsSupportCueQueuePageDto([
    void updates(LmsAnalyticsSupportCueQueuePageDtoBuilder b),
  ]) = _$LmsAnalyticsSupportCueQueuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsSupportCueQueuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsSupportCueQueuePageDto> get serializer =>
      _$LmsAnalyticsSupportCueQueuePageDtoSerializer();
}

class _$LmsAnalyticsSupportCueQueuePageDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsSupportCueQueuePageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsSupportCueQueuePageDto,
    _$LmsAnalyticsSupportCueQueuePageDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsSupportCueQueuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsSupportCueQueuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAnalyticsSupportCueQueueRowDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalOpen';
    yield serializers.serialize(
      object.totalOpen,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsSupportCueQueuePageDto object, {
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
    required LmsAnalyticsSupportCueQueuePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAnalyticsSupportCueQueueRowDto),
                    ]),
                  )
                  as BuiltList<LmsAnalyticsSupportCueQueueRowDto>;
          result.rows.replace(valueDes);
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
        case r'totalOpen':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalOpen = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsSupportCueQueuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsSupportCueQueuePageDtoBuilder();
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
