//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_ceremony_version_view.g.dart';

/// TertiaryCeremonyVersionView
///
/// Properties:
/// * [id]
/// * [ceremonyKey]
/// * [versionNo]
/// * [audience]
/// * [capacity]
/// * [intervalStart]
/// * [intervalEnd]
/// * [status]
/// * [replayed]
@BuiltValue()
abstract class TertiaryCeremonyVersionView
    implements
        Built<TertiaryCeremonyVersionView, TertiaryCeremonyVersionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'ceremony_key')
  String get ceremonyKey;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'capacity')
  int get capacity;

  @BuiltValueField(wireName: r'interval_start')
  DateTime get intervalStart;

  @BuiltValueField(wireName: r'interval_end')
  DateTime get intervalEnd;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryCeremonyVersionView._();

  factory TertiaryCeremonyVersionView([
    void updates(TertiaryCeremonyVersionViewBuilder b),
  ]) = _$TertiaryCeremonyVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCeremonyVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCeremonyVersionView> get serializer =>
      _$TertiaryCeremonyVersionViewSerializer();
}

class _$TertiaryCeremonyVersionViewSerializer
    implements PrimitiveSerializer<TertiaryCeremonyVersionView> {
  @override
  final Iterable<Type> types = const [
    TertiaryCeremonyVersionView,
    _$TertiaryCeremonyVersionView,
  ];

  @override
  final String wireName = r'TertiaryCeremonyVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCeremonyVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_key';
    yield serializers.serialize(
      object.ceremonyKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(int),
    );
    yield r'interval_start';
    yield serializers.serialize(
      object.intervalStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'interval_end';
    yield serializers.serialize(
      object.intervalEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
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
    TertiaryCeremonyVersionView object, {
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
    required TertiaryCeremonyVersionViewBuilder result,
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
        case r'ceremony_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.capacity = valueDes;
          break;
        case r'interval_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalStart = valueDes;
          break;
        case r'interval_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalEnd = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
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
  TertiaryCeremonyVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCeremonyVersionViewBuilder();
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
