//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_case_fact_view.g.dart';

/// ConductCaseFactView
///
/// Properties:
/// * [id]
/// * [factKind]
/// * [factVersion]
/// * [reasonCode]
/// * [authorityActor]
/// * [createdAt]
@BuiltValue()
abstract class ConductCaseFactView
    implements Built<ConductCaseFactView, ConductCaseFactViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fact_kind')
  String get factKind;

  @BuiltValueField(wireName: r'fact_version')
  int get factVersion;

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  @BuiltValueField(wireName: r'authority_actor')
  String get authorityActor;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  ConductCaseFactView._();

  factory ConductCaseFactView([void updates(ConductCaseFactViewBuilder b)]) =
      _$ConductCaseFactView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductCaseFactViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductCaseFactView> get serializer =>
      _$ConductCaseFactViewSerializer();
}

class _$ConductCaseFactViewSerializer
    implements PrimitiveSerializer<ConductCaseFactView> {
  @override
  final Iterable<Type> types = const [
    ConductCaseFactView,
    _$ConductCaseFactView,
  ];

  @override
  final String wireName = r'ConductCaseFactView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductCaseFactView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'authority_actor';
    yield serializers.serialize(
      object.authorityActor,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductCaseFactView object, {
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
    required ConductCaseFactViewBuilder result,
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
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'authority_actor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityActor = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductCaseFactView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductCaseFactViewBuilder();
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
