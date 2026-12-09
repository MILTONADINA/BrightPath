//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_message_exclusion_counts_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_snapshot_dto.g.dart';

/// RecordBoundariesMessageSnapshotDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [intentId]
/// * [organizationId]
/// * [classId]
/// * [purpose] - Server-derived purpose
/// * [dispatchState]
/// * [estimatedCount] - Candidates found when the audience was derived
/// * [excludedCount] - Candidates excluded at derivation
/// * [committedCount] - Recipients committed in the durable audience
/// * [exclusionCounts]
/// * [attachmentFileIds]
/// * [acceptedAt]
@BuiltValue()
abstract class RecordBoundariesMessageSnapshotDto
    implements
        Built<
          RecordBoundariesMessageSnapshotDto,
          RecordBoundariesMessageSnapshotDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  RecordBoundariesMessageSnapshotDtoKindEnum get kind;
  // enum kindEnum {  class,  direct,  group,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Server-derived purpose
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'dispatch_state')
  RecordBoundariesMessageSnapshotDtoDispatchStateEnum get dispatchState;
  // enum dispatchStateEnum {  accepted,  dispatching,  complete,  };

  /// Candidates found when the audience was derived
  @BuiltValueField(wireName: r'estimated_count')
  num get estimatedCount;

  /// Candidates excluded at derivation
  @BuiltValueField(wireName: r'excluded_count')
  num get excludedCount;

  /// Recipients committed in the durable audience
  @BuiltValueField(wireName: r'committed_count')
  num get committedCount;

  @BuiltValueField(wireName: r'exclusion_counts')
  RecordBoundariesMessageExclusionCountsDto get exclusionCounts;

  @BuiltValueField(wireName: r'attachment_file_ids')
  BuiltList<String> get attachmentFileIds;

  @BuiltValueField(wireName: r'accepted_at')
  DateTime get acceptedAt;

  RecordBoundariesMessageSnapshotDto._();

  factory RecordBoundariesMessageSnapshotDto([
    void updates(RecordBoundariesMessageSnapshotDtoBuilder b),
  ]) = _$RecordBoundariesMessageSnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageSnapshotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageSnapshotDto> get serializer =>
      _$RecordBoundariesMessageSnapshotDtoSerializer();
}

class _$RecordBoundariesMessageSnapshotDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageSnapshotDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageSnapshotDto,
    _$RecordBoundariesMessageSnapshotDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageSnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageSnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordBoundariesMessageSnapshotDtoKindEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'dispatch_state';
    yield serializers.serialize(
      object.dispatchState,
      specifiedType: const FullType(
        RecordBoundariesMessageSnapshotDtoDispatchStateEnum,
      ),
    );
    yield r'estimated_count';
    yield serializers.serialize(
      object.estimatedCount,
      specifiedType: const FullType(num),
    );
    yield r'excluded_count';
    yield serializers.serialize(
      object.excludedCount,
      specifiedType: const FullType(num),
    );
    yield r'committed_count';
    yield serializers.serialize(
      object.committedCount,
      specifiedType: const FullType(num),
    );
    yield r'exclusion_counts';
    yield serializers.serialize(
      object.exclusionCounts,
      specifiedType: const FullType(RecordBoundariesMessageExclusionCountsDto),
    );
    yield r'attachment_file_ids';
    yield serializers.serialize(
      object.attachmentFileIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'accepted_at';
    yield serializers.serialize(
      object.acceptedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageSnapshotDto object, {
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
    required RecordBoundariesMessageSnapshotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageSnapshotDtoKindEnum,
                    ),
                  )
                  as RecordBoundariesMessageSnapshotDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'dispatch_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageSnapshotDtoDispatchStateEnum,
                    ),
                  )
                  as RecordBoundariesMessageSnapshotDtoDispatchStateEnum;
          result.dispatchState = valueDes;
          break;
        case r'estimated_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.estimatedCount = valueDes;
          break;
        case r'excluded_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.excludedCount = valueDes;
          break;
        case r'committed_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.committedCount = valueDes;
          break;
        case r'exclusion_counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageExclusionCountsDto,
                    ),
                  )
                  as RecordBoundariesMessageExclusionCountsDto;
          result.exclusionCounts.replace(valueDes);
          break;
        case r'attachment_file_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.attachmentFileIds.replace(valueDes);
          break;
        case r'accepted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acceptedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageSnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageSnapshotDtoBuilder();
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

class RecordBoundariesMessageSnapshotDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'class')
  static const RecordBoundariesMessageSnapshotDtoKindEnum class_ =
      _$recordBoundariesMessageSnapshotDtoKindEnum_class_;
  @BuiltValueEnumConst(wireName: r'direct')
  static const RecordBoundariesMessageSnapshotDtoKindEnum direct =
      _$recordBoundariesMessageSnapshotDtoKindEnum_direct;
  @BuiltValueEnumConst(wireName: r'group')
  static const RecordBoundariesMessageSnapshotDtoKindEnum group =
      _$recordBoundariesMessageSnapshotDtoKindEnum_group;

  static Serializer<RecordBoundariesMessageSnapshotDtoKindEnum>
  get serializer => _$recordBoundariesMessageSnapshotDtoKindEnumSerializer;

  const RecordBoundariesMessageSnapshotDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordBoundariesMessageSnapshotDtoKindEnum> get values =>
      _$recordBoundariesMessageSnapshotDtoKindEnumValues;
  static RecordBoundariesMessageSnapshotDtoKindEnum valueOf(String name) =>
      _$recordBoundariesMessageSnapshotDtoKindEnumValueOf(name);
}

class RecordBoundariesMessageSnapshotDtoDispatchStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const RecordBoundariesMessageSnapshotDtoDispatchStateEnum accepted =
      _$recordBoundariesMessageSnapshotDtoDispatchStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'dispatching')
  static const RecordBoundariesMessageSnapshotDtoDispatchStateEnum dispatching =
      _$recordBoundariesMessageSnapshotDtoDispatchStateEnum_dispatching;
  @BuiltValueEnumConst(wireName: r'complete')
  static const RecordBoundariesMessageSnapshotDtoDispatchStateEnum complete =
      _$recordBoundariesMessageSnapshotDtoDispatchStateEnum_complete;

  static Serializer<RecordBoundariesMessageSnapshotDtoDispatchStateEnum>
  get serializer =>
      _$recordBoundariesMessageSnapshotDtoDispatchStateEnumSerializer;

  const RecordBoundariesMessageSnapshotDtoDispatchStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesMessageSnapshotDtoDispatchStateEnum>
  get values => _$recordBoundariesMessageSnapshotDtoDispatchStateEnumValues;
  static RecordBoundariesMessageSnapshotDtoDispatchStateEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageSnapshotDtoDispatchStateEnumValueOf(name);
}
