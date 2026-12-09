//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_restoration_record_view.g.dart';

/// ConductRestorationRecordView
///
/// Properties:
/// * [id]
/// * [appealId]
/// * [replayed]
@BuiltValue()
abstract class ConductRestorationRecordView
    implements
        Built<
          ConductRestorationRecordView,
          ConductRestorationRecordViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'appeal_id')
  String get appealId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductRestorationRecordView._();

  factory ConductRestorationRecordView([
    void updates(ConductRestorationRecordViewBuilder b),
  ]) = _$ConductRestorationRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductRestorationRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductRestorationRecordView> get serializer =>
      _$ConductRestorationRecordViewSerializer();
}

class _$ConductRestorationRecordViewSerializer
    implements PrimitiveSerializer<ConductRestorationRecordView> {
  @override
  final Iterable<Type> types = const [
    ConductRestorationRecordView,
    _$ConductRestorationRecordView,
  ];

  @override
  final String wireName = r'ConductRestorationRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductRestorationRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'appeal_id';
    yield serializers.serialize(
      object.appealId,
      specifiedType: const FullType(String),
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
    ConductRestorationRecordView object, {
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
    required ConductRestorationRecordViewBuilder result,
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
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealId = valueDes;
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
  ConductRestorationRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductRestorationRecordViewBuilder();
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
