//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_ceremony_registration_view.g.dart';

/// TertiaryCeremonyRegistrationView
///
/// Properties:
/// * [id]
/// * [ceremonyId]
/// * [awardId]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class TertiaryCeremonyRegistrationView
    implements
        Built<
          TertiaryCeremonyRegistrationView,
          TertiaryCeremonyRegistrationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'ceremony_id')
  String get ceremonyId;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryCeremonyRegistrationView._();

  factory TertiaryCeremonyRegistrationView([
    void updates(TertiaryCeremonyRegistrationViewBuilder b),
  ]) = _$TertiaryCeremonyRegistrationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCeremonyRegistrationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCeremonyRegistrationView> get serializer =>
      _$TertiaryCeremonyRegistrationViewSerializer();
}

class _$TertiaryCeremonyRegistrationViewSerializer
    implements PrimitiveSerializer<TertiaryCeremonyRegistrationView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCeremonyRegistrationView,
    _$TertiaryCeremonyRegistrationView,
  ];

  @override
  final String wireName = r'TertiaryCeremonyRegistrationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCeremonyRegistrationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_id';
    yield serializers.serialize(
      object.ceremonyId,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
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
    TertiaryCeremonyRegistrationView object, {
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
    required TertiaryCeremonyRegistrationViewBuilder result,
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
        case r'ceremony_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyId = valueDes;
          break;
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
  TertiaryCeremonyRegistrationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCeremonyRegistrationViewBuilder();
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
