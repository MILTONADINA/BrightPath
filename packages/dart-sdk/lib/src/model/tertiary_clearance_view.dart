//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_clearance_view.g.dart';

/// TertiaryClearanceView
///
/// Properties:
/// * [id]
/// * [kind]
/// * [status]
/// * [restrictionScope]
/// * [noticeRef]
/// * [appealUntil]
/// * [versionNo]
/// * [supersedesId]
/// * [replayed]
@BuiltValue()
abstract class TertiaryClearanceView
    implements Built<TertiaryClearanceView, TertiaryClearanceViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'restriction_scope')
  String? get restrictionScope;

  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime? get appealUntil;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryClearanceView._();

  factory TertiaryClearanceView([
    void updates(TertiaryClearanceViewBuilder b),
  ]) = _$TertiaryClearanceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClearanceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClearanceView> get serializer =>
      _$TertiaryClearanceViewSerializer();
}

class _$TertiaryClearanceViewSerializer
    implements PrimitiveSerializer<TertiaryClearanceView> {
  @override
  final Iterable<Type> types = const [
    TertiaryClearanceView,
    _$TertiaryClearanceView,
  ];

  @override
  final String wireName = r'TertiaryClearanceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClearanceView object, {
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
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'restriction_scope';
    yield object.restrictionScope == null
        ? null
        : serializers.serialize(
            object.restrictionScope,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_ref';
    yield object.noticeRef == null
        ? null
        : serializers.serialize(
            object.noticeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_until';
    yield object.appealUntil == null
        ? null
        : serializers.serialize(
            object.appealUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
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
    TertiaryClearanceView object, {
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
    required TertiaryClearanceViewBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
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
        case r'restriction_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.restrictionScope = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'appeal_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.appealUntil = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
  TertiaryClearanceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClearanceViewBuilder();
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
