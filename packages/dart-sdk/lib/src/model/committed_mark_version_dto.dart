//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/committed_mark_history_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'committed_mark_version_dto.g.dart';

/// CommittedMarkVersionDto
///
/// Properties:
/// * [learnerId]
/// * [committedStatus] - The mark as committed; never rewritten by a correction
/// * [currentStatus] - Status of the latest accepted correction, else the committed mark
/// * [versionNo] - Current version: 1 is the commit mark, n is correction n. Send it as base_version_no on POST /attendance/commits/{commit_id}/corrections.
/// * [versions] - Every version of this mark, oldest first; present only with include_history=true
@BuiltValue()
abstract class CommittedMarkVersionDto
    implements Built<CommittedMarkVersionDto, CommittedMarkVersionDtoBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// The mark as committed; never rewritten by a correction
  @BuiltValueField(wireName: r'committed_status')
  CommittedMarkVersionDtoCommittedStatusEnum get committedStatus;
  // enum committedStatusEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  /// Status of the latest accepted correction, else the committed mark
  @BuiltValueField(wireName: r'current_status')
  CommittedMarkVersionDtoCurrentStatusEnum get currentStatus;
  // enum currentStatusEnum {  PRESENT,  ABSENT,  EXCUSED,  };

  /// Current version: 1 is the commit mark, n is correction n. Send it as base_version_no on POST /attendance/commits/{commit_id}/corrections.
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// Every version of this mark, oldest first; present only with include_history=true
  @BuiltValueField(wireName: r'versions')
  BuiltList<CommittedMarkHistoryEntryDto>? get versions;

  CommittedMarkVersionDto._();

  factory CommittedMarkVersionDto([
    void updates(CommittedMarkVersionDtoBuilder b),
  ]) = _$CommittedMarkVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommittedMarkVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommittedMarkVersionDto> get serializer =>
      _$CommittedMarkVersionDtoSerializer();
}

class _$CommittedMarkVersionDtoSerializer
    implements PrimitiveSerializer<CommittedMarkVersionDto> {
  @override
  final Iterable<Type> types = const [
    CommittedMarkVersionDto,
    _$CommittedMarkVersionDto,
  ];

  @override
  final String wireName = r'CommittedMarkVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommittedMarkVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'committed_status';
    yield serializers.serialize(
      object.committedStatus,
      specifiedType: const FullType(CommittedMarkVersionDtoCommittedStatusEnum),
    );
    yield r'current_status';
    yield serializers.serialize(
      object.currentStatus,
      specifiedType: const FullType(CommittedMarkVersionDtoCurrentStatusEnum),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    if (object.versions != null) {
      yield r'versions';
      yield serializers.serialize(
        object.versions,
        specifiedType: const FullType(BuiltList, [
          FullType(CommittedMarkHistoryEntryDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommittedMarkVersionDto object, {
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
    required CommittedMarkVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'committed_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommittedMarkVersionDtoCommittedStatusEnum,
                    ),
                  )
                  as CommittedMarkVersionDtoCommittedStatusEnum;
          result.committedStatus = valueDes;
          break;
        case r'current_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommittedMarkVersionDtoCurrentStatusEnum,
                    ),
                  )
                  as CommittedMarkVersionDtoCurrentStatusEnum;
          result.currentStatus = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommittedMarkHistoryEntryDto),
                    ]),
                  )
                  as BuiltList<CommittedMarkHistoryEntryDto>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommittedMarkVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommittedMarkVersionDtoBuilder();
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

class CommittedMarkVersionDtoCommittedStatusEnum extends EnumClass {
  /// The mark as committed; never rewritten by a correction
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const CommittedMarkVersionDtoCommittedStatusEnum PRESENT =
      _$committedMarkVersionDtoCommittedStatusEnum_PRESENT;

  /// The mark as committed; never rewritten by a correction
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const CommittedMarkVersionDtoCommittedStatusEnum ABSENT =
      _$committedMarkVersionDtoCommittedStatusEnum_ABSENT;

  /// The mark as committed; never rewritten by a correction
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const CommittedMarkVersionDtoCommittedStatusEnum EXCUSED =
      _$committedMarkVersionDtoCommittedStatusEnum_EXCUSED;

  static Serializer<CommittedMarkVersionDtoCommittedStatusEnum>
  get serializer => _$committedMarkVersionDtoCommittedStatusEnumSerializer;

  const CommittedMarkVersionDtoCommittedStatusEnum._(String name) : super(name);

  static BuiltSet<CommittedMarkVersionDtoCommittedStatusEnum> get values =>
      _$committedMarkVersionDtoCommittedStatusEnumValues;
  static CommittedMarkVersionDtoCommittedStatusEnum valueOf(String name) =>
      _$committedMarkVersionDtoCommittedStatusEnumValueOf(name);
}

class CommittedMarkVersionDtoCurrentStatusEnum extends EnumClass {
  /// Status of the latest accepted correction, else the committed mark
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const CommittedMarkVersionDtoCurrentStatusEnum PRESENT =
      _$committedMarkVersionDtoCurrentStatusEnum_PRESENT;

  /// Status of the latest accepted correction, else the committed mark
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const CommittedMarkVersionDtoCurrentStatusEnum ABSENT =
      _$committedMarkVersionDtoCurrentStatusEnum_ABSENT;

  /// Status of the latest accepted correction, else the committed mark
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const CommittedMarkVersionDtoCurrentStatusEnum EXCUSED =
      _$committedMarkVersionDtoCurrentStatusEnum_EXCUSED;

  static Serializer<CommittedMarkVersionDtoCurrentStatusEnum> get serializer =>
      _$committedMarkVersionDtoCurrentStatusEnumSerializer;

  const CommittedMarkVersionDtoCurrentStatusEnum._(String name) : super(name);

  static BuiltSet<CommittedMarkVersionDtoCurrentStatusEnum> get values =>
      _$committedMarkVersionDtoCurrentStatusEnumValues;
  static CommittedMarkVersionDtoCurrentStatusEnum valueOf(String name) =>
      _$committedMarkVersionDtoCurrentStatusEnumValueOf(name);
}
