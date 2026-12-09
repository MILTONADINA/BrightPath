//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/conduct_allegation_partition_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_allegation_read_view.g.dart';

/// ConductAllegationReadView
///
/// Properties:
/// * [view]
/// * [grantedPartitions]
/// * [deniedPartitions]
@BuiltValue()
abstract class ConductAllegationReadView
    implements
        Built<ConductAllegationReadView, ConductAllegationReadViewBuilder> {
  @BuiltValueField(wireName: r'view')
  ConductAllegationPartitionView get view;

  @BuiltValueField(wireName: r'granted_partitions')
  BuiltList<ConductAllegationReadViewGrantedPartitionsEnum>
  get grantedPartitions;
  // enum grantedPartitionsEnum {  allegation,  witness,  protected_evidence,  safeguarding,  appeal,  outcome,  };

  @BuiltValueField(wireName: r'denied_partitions')
  BuiltList<ConductAllegationReadViewDeniedPartitionsEnum> get deniedPartitions;
  // enum deniedPartitionsEnum {  allegation,  witness,  protected_evidence,  safeguarding,  appeal,  outcome,  };

  ConductAllegationReadView._();

  factory ConductAllegationReadView([
    void updates(ConductAllegationReadViewBuilder b),
  ]) = _$ConductAllegationReadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAllegationReadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAllegationReadView> get serializer =>
      _$ConductAllegationReadViewSerializer();
}

class _$ConductAllegationReadViewSerializer
    implements PrimitiveSerializer<ConductAllegationReadView> {
  @override
  final Iterable<Type> types = const [
    ConductAllegationReadView,
    _$ConductAllegationReadView,
  ];

  @override
  final String wireName = r'ConductAllegationReadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAllegationReadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'view';
    yield serializers.serialize(
      object.view,
      specifiedType: const FullType(ConductAllegationPartitionView),
    );
    yield r'granted_partitions';
    yield serializers.serialize(
      object.grantedPartitions,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductAllegationReadViewGrantedPartitionsEnum),
      ]),
    );
    yield r'denied_partitions';
    yield serializers.serialize(
      object.deniedPartitions,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductAllegationReadViewDeniedPartitionsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductAllegationReadView object, {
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
    required ConductAllegationReadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'view':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductAllegationPartitionView,
                    ),
                  )
                  as ConductAllegationPartitionView;
          result.view.replace(valueDes);
          break;
        case r'granted_partitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductAllegationReadViewGrantedPartitionsEnum),
                    ]),
                  )
                  as BuiltList<ConductAllegationReadViewGrantedPartitionsEnum>;
          result.grantedPartitions.replace(valueDes);
          break;
        case r'denied_partitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductAllegationReadViewDeniedPartitionsEnum),
                    ]),
                  )
                  as BuiltList<ConductAllegationReadViewDeniedPartitionsEnum>;
          result.deniedPartitions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductAllegationReadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAllegationReadViewBuilder();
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

class ConductAllegationReadViewGrantedPartitionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allegation')
  static const ConductAllegationReadViewGrantedPartitionsEnum allegation =
      _$conductAllegationReadViewGrantedPartitionsEnum_allegation;
  @BuiltValueEnumConst(wireName: r'witness')
  static const ConductAllegationReadViewGrantedPartitionsEnum witness =
      _$conductAllegationReadViewGrantedPartitionsEnum_witness;
  @BuiltValueEnumConst(wireName: r'protected_evidence')
  static const ConductAllegationReadViewGrantedPartitionsEnum
  protectedEvidence =
      _$conductAllegationReadViewGrantedPartitionsEnum_protectedEvidence;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const ConductAllegationReadViewGrantedPartitionsEnum safeguarding =
      _$conductAllegationReadViewGrantedPartitionsEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ConductAllegationReadViewGrantedPartitionsEnum appeal =
      _$conductAllegationReadViewGrantedPartitionsEnum_appeal;
  @BuiltValueEnumConst(wireName: r'outcome')
  static const ConductAllegationReadViewGrantedPartitionsEnum outcome =
      _$conductAllegationReadViewGrantedPartitionsEnum_outcome;

  static Serializer<ConductAllegationReadViewGrantedPartitionsEnum>
  get serializer => _$conductAllegationReadViewGrantedPartitionsEnumSerializer;

  const ConductAllegationReadViewGrantedPartitionsEnum._(String name)
    : super(name);

  static BuiltSet<ConductAllegationReadViewGrantedPartitionsEnum> get values =>
      _$conductAllegationReadViewGrantedPartitionsEnumValues;
  static ConductAllegationReadViewGrantedPartitionsEnum valueOf(String name) =>
      _$conductAllegationReadViewGrantedPartitionsEnumValueOf(name);
}

class ConductAllegationReadViewDeniedPartitionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allegation')
  static const ConductAllegationReadViewDeniedPartitionsEnum allegation =
      _$conductAllegationReadViewDeniedPartitionsEnum_allegation;
  @BuiltValueEnumConst(wireName: r'witness')
  static const ConductAllegationReadViewDeniedPartitionsEnum witness =
      _$conductAllegationReadViewDeniedPartitionsEnum_witness;
  @BuiltValueEnumConst(wireName: r'protected_evidence')
  static const ConductAllegationReadViewDeniedPartitionsEnum protectedEvidence =
      _$conductAllegationReadViewDeniedPartitionsEnum_protectedEvidence;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const ConductAllegationReadViewDeniedPartitionsEnum safeguarding =
      _$conductAllegationReadViewDeniedPartitionsEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ConductAllegationReadViewDeniedPartitionsEnum appeal =
      _$conductAllegationReadViewDeniedPartitionsEnum_appeal;
  @BuiltValueEnumConst(wireName: r'outcome')
  static const ConductAllegationReadViewDeniedPartitionsEnum outcome =
      _$conductAllegationReadViewDeniedPartitionsEnum_outcome;

  static Serializer<ConductAllegationReadViewDeniedPartitionsEnum>
  get serializer => _$conductAllegationReadViewDeniedPartitionsEnumSerializer;

  const ConductAllegationReadViewDeniedPartitionsEnum._(String name)
    : super(name);

  static BuiltSet<ConductAllegationReadViewDeniedPartitionsEnum> get values =>
      _$conductAllegationReadViewDeniedPartitionsEnumValues;
  static ConductAllegationReadViewDeniedPartitionsEnum valueOf(String name) =>
      _$conductAllegationReadViewDeniedPartitionsEnumValueOf(name);
}
