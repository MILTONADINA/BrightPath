//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'committed_mark_history_entry_dto.g.dart';

/// CommittedMarkHistoryEntryDto
///
/// Properties:
/// * [versionNo]
/// * [status]
/// * [recordedAt] - When this version was recorded (the commit time for version 1)
@BuiltValue()
abstract class CommittedMarkHistoryEntryDto
    implements
        Built<CommittedMarkHistoryEntryDto,
            CommittedMarkHistoryEntryDtoBuilder> {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  CommittedMarkHistoryEntryDtoStatusEnum get status;
  // enum statusEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  /// When this version was recorded (the commit time for version 1)
  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  CommittedMarkHistoryEntryDto._();

  factory CommittedMarkHistoryEntryDto(
          [void updates(CommittedMarkHistoryEntryDtoBuilder b)]) =
      _$CommittedMarkHistoryEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommittedMarkHistoryEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommittedMarkHistoryEntryDto> get serializer =>
      _$CommittedMarkHistoryEntryDtoSerializer();
}

class _$CommittedMarkHistoryEntryDtoSerializer
    implements PrimitiveSerializer<CommittedMarkHistoryEntryDto> {
  @override
  final Iterable<Type> types = const [
    CommittedMarkHistoryEntryDto,
    _$CommittedMarkHistoryEntryDto
  ];

  @override
  final String wireName = r'CommittedMarkHistoryEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommittedMarkHistoryEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CommittedMarkHistoryEntryDtoStatusEnum),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommittedMarkHistoryEntryDto object, {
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
    required CommittedMarkHistoryEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommittedMarkHistoryEntryDtoStatusEnum),
          ) as CommittedMarkHistoryEntryDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'recorded_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommittedMarkHistoryEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommittedMarkHistoryEntryDtoBuilder();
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

class CommittedMarkHistoryEntryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const CommittedMarkHistoryEntryDtoStatusEnum PRESENT =
      _$committedMarkHistoryEntryDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const CommittedMarkHistoryEntryDtoStatusEnum ABSENT =
      _$committedMarkHistoryEntryDtoStatusEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const CommittedMarkHistoryEntryDtoStatusEnum EXCUSED =
      _$committedMarkHistoryEntryDtoStatusEnum_EXCUSED;

  static Serializer<CommittedMarkHistoryEntryDtoStatusEnum> get serializer =>
      _$committedMarkHistoryEntryDtoStatusEnumSerializer;

  const CommittedMarkHistoryEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CommittedMarkHistoryEntryDtoStatusEnum> get values =>
      _$committedMarkHistoryEntryDtoStatusEnumValues;
  static CommittedMarkHistoryEntryDtoStatusEnum valueOf(String name) =>
      _$committedMarkHistoryEntryDtoStatusEnumValueOf(name);
}
