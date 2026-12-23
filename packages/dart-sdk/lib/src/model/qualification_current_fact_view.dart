//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/qualification_fact_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'qualification_current_fact_view.g.dart';

/// QualificationCurrentFactView
///
/// Properties:
/// * [state]
/// * [code]
/// * [fact]
@BuiltValue()
abstract class QualificationCurrentFactView
    implements
        Built<QualificationCurrentFactView,
            QualificationCurrentFactViewBuilder> {
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'fact')
  QualificationFactView? get fact;

  QualificationCurrentFactView._();

  factory QualificationCurrentFactView(
          [void updates(QualificationCurrentFactViewBuilder b)]) =
      _$QualificationCurrentFactView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QualificationCurrentFactViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QualificationCurrentFactView> get serializer =>
      _$QualificationCurrentFactViewSerializer();
}

class _$QualificationCurrentFactViewSerializer
    implements PrimitiveSerializer<QualificationCurrentFactView> {
  @override
  final Iterable<Type> types = const [
    QualificationCurrentFactView,
    _$QualificationCurrentFactView
  ];

  @override
  final String wireName = r'QualificationCurrentFactView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QualificationCurrentFactView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield object.code == null
        ? null
        : serializers.serialize(
            object.code,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fact';
    yield object.fact == null
        ? null
        : serializers.serialize(
            object.fact,
            specifiedType: const FullType.nullable(QualificationFactView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    QualificationCurrentFactView object, {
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
    required QualificationCurrentFactViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        case r'fact':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(QualificationFactView),
          ) as QualificationFactView?;
          if (valueDes == null) continue;
          result.fact.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QualificationCurrentFactView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QualificationCurrentFactViewBuilder();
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
