//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_case_fact_record_view.g.dart';

/// ConductCaseFactRecordView
///
/// Properties:
/// * [factId]
/// * [factKind]
/// * [factVersion]
/// * [replayed]
@BuiltValue()
abstract class ConductCaseFactRecordView
    implements
        Built<ConductCaseFactRecordView, ConductCaseFactRecordViewBuilder> {
  @BuiltValueField(wireName: r'fact_id')
  String get factId;

  @BuiltValueField(wireName: r'fact_kind')
  String get factKind;

  @BuiltValueField(wireName: r'fact_version')
  int get factVersion;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductCaseFactRecordView._();

  factory ConductCaseFactRecordView([
    void updates(ConductCaseFactRecordViewBuilder b),
  ]) = _$ConductCaseFactRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductCaseFactRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductCaseFactRecordView> get serializer =>
      _$ConductCaseFactRecordViewSerializer();
}

class _$ConductCaseFactRecordViewSerializer
    implements PrimitiveSerializer<ConductCaseFactRecordView> {
  @override
  final Iterable<Type> types = const [
    ConductCaseFactRecordView,
    _$ConductCaseFactRecordView,
  ];

  @override
  final String wireName = r'ConductCaseFactRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductCaseFactRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fact_id';
    yield serializers.serialize(
      object.factId,
      specifiedType: const FullType(String),
    );
    yield r'fact_kind';
    yield serializers.serialize(
      object.factKind,
      specifiedType: const FullType(String),
    );
    yield r'fact_version';
    yield serializers.serialize(
      object.factVersion,
      specifiedType: const FullType(int),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductCaseFactRecordView object, {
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
    required ConductCaseFactRecordViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fact_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factId = valueDes;
          break;
        case r'fact_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factKind = valueDes;
          break;
        case r'fact_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.factVersion = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductCaseFactRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductCaseFactRecordViewBuilder();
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
