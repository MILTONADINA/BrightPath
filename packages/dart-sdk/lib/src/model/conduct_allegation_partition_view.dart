//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_allegation_partition_view.g.dart';

/// ConductAllegationPartitionView
///
/// Properties:
/// * [allegationId]
/// * [learnerStatus]
/// * [narrative]
/// * [reporterUserId]
/// * [witnessNames]
/// * [evidenceIds]
/// * [safeguardingNote]
/// * [outcomeSummary]
/// * [appealSummary]
@BuiltValue()
abstract class ConductAllegationPartitionView
    implements
        Built<
          ConductAllegationPartitionView,
          ConductAllegationPartitionViewBuilder
        > {
  @BuiltValueField(wireName: r'allegationId')
  String get allegationId;

  @BuiltValueField(wireName: r'learnerStatus')
  String get learnerStatus;

  @BuiltValueField(wireName: r'narrative')
  String? get narrative;

  @BuiltValueField(wireName: r'reporterUserId')
  String? get reporterUserId;

  @BuiltValueField(wireName: r'witnessNames')
  BuiltList<String>? get witnessNames;

  @BuiltValueField(wireName: r'evidenceIds')
  BuiltList<String>? get evidenceIds;

  @BuiltValueField(wireName: r'safeguardingNote')
  String? get safeguardingNote;

  @BuiltValueField(wireName: r'outcomeSummary')
  String? get outcomeSummary;

  @BuiltValueField(wireName: r'appealSummary')
  String? get appealSummary;

  ConductAllegationPartitionView._();

  factory ConductAllegationPartitionView([
    void updates(ConductAllegationPartitionViewBuilder b),
  ]) = _$ConductAllegationPartitionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAllegationPartitionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAllegationPartitionView> get serializer =>
      _$ConductAllegationPartitionViewSerializer();
}

class _$ConductAllegationPartitionViewSerializer
    implements PrimitiveSerializer<ConductAllegationPartitionView> {
  @override
  final Iterable<Type> types = const [
    ConductAllegationPartitionView,
    _$ConductAllegationPartitionView,
  ];

  @override
  final String wireName = r'ConductAllegationPartitionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAllegationPartitionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allegationId';
    yield serializers.serialize(
      object.allegationId,
      specifiedType: const FullType(String),
    );
    yield r'learnerStatus';
    yield serializers.serialize(
      object.learnerStatus,
      specifiedType: const FullType(String),
    );
    if (object.narrative != null) {
      yield r'narrative';
      yield serializers.serialize(
        object.narrative,
        specifiedType: const FullType(String),
      );
    }
    if (object.reporterUserId != null) {
      yield r'reporterUserId';
      yield serializers.serialize(
        object.reporterUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.witnessNames != null) {
      yield r'witnessNames';
      yield serializers.serialize(
        object.witnessNames,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.evidenceIds != null) {
      yield r'evidenceIds';
      yield serializers.serialize(
        object.evidenceIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.safeguardingNote != null) {
      yield r'safeguardingNote';
      yield serializers.serialize(
        object.safeguardingNote,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.outcomeSummary != null) {
      yield r'outcomeSummary';
      yield serializers.serialize(
        object.outcomeSummary,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.appealSummary != null) {
      yield r'appealSummary';
      yield serializers.serialize(
        object.appealSummary,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductAllegationPartitionView object, {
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
    required ConductAllegationPartitionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allegationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allegationId = valueDes;
          break;
        case r'learnerStatus':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerStatus = valueDes;
          break;
        case r'narrative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.narrative = valueDes;
          break;
        case r'reporterUserId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reporterUserId = valueDes;
          break;
        case r'witnessNames':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.witnessNames.replace(valueDes);
          break;
        case r'evidenceIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceIds.replace(valueDes);
          break;
        case r'safeguardingNote':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.safeguardingNote = valueDes;
          break;
        case r'outcomeSummary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.outcomeSummary = valueDes;
          break;
        case r'appealSummary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealSummary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductAllegationPartitionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAllegationPartitionViewBuilder();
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
