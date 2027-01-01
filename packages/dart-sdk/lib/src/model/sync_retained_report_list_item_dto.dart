//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_retained_report_list_item_dto.g.dart';

/// SyncRetainedReportListItemDto
///
/// Properties:
/// * [id]
/// * [reportKind]
/// * [asOfObservedAt]
@BuiltValue()
abstract class SyncRetainedReportListItemDto
    implements
        Built<SyncRetainedReportListItemDto,
            SyncRetainedReportListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'report_kind')
  String get reportKind;

  @BuiltValueField(wireName: r'as_of_observed_at')
  DateTime get asOfObservedAt;

  SyncRetainedReportListItemDto._();

  factory SyncRetainedReportListItemDto(
          [void updates(SyncRetainedReportListItemDtoBuilder b)]) =
      _$SyncRetainedReportListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRetainedReportListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRetainedReportListItemDto> get serializer =>
      _$SyncRetainedReportListItemDtoSerializer();
}

class _$SyncRetainedReportListItemDtoSerializer
    implements PrimitiveSerializer<SyncRetainedReportListItemDto> {
  @override
  final Iterable<Type> types = const [
    SyncRetainedReportListItemDto,
    _$SyncRetainedReportListItemDto
  ];

  @override
  final String wireName = r'SyncRetainedReportListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRetainedReportListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'report_kind';
    yield serializers.serialize(
      object.reportKind,
      specifiedType: const FullType(String),
    );
    yield r'as_of_observed_at';
    yield serializers.serialize(
      object.asOfObservedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRetainedReportListItemDto object, {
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
    required SyncRetainedReportListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'report_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reportKind = valueDes;
          break;
        case r'as_of_observed_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOfObservedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRetainedReportListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRetainedReportListItemDtoBuilder();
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
